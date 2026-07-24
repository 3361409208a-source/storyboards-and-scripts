const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const app = express();
const PORT = process.env.PORT || 3000;
const WORKSPACE_DIR = __dirname;
const STORYBOARD_DIR = path.join(__dirname, '分镜头脚本');
const PROMPT_DIR = path.join(__dirname, 'AI画面与视频提示词');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/角色人设与三视图', express.static(path.join(__dirname, '角色人设与三视图')));

marked.setOptions({
  breaks: true,
  gfm: true
});

function extractTitle(content, filename) {
  const firstLine = content.split('\n')[0] || '';
  let title = firstLine.replace(/^#+\s*/, '').trim();
  if (!title) {
    title = filename.replace(/\.md$/, '');
  }
  return title;
}

// Get metadata of all files (episodes, docs, storyboards, prompts)
app.get('/api/files', (req, res) => {
  try {
    const files = fs.readdirSync(WORKSPACE_DIR);
    const result = {
      episodes: [],
      storyboards: [],
      prompts: [],
      docs: []
    };

    // Parse workspace md files (Literary Scripts & Core Docs)
    files.forEach(file => {
      if (!file.endsWith('.md')) return;

      const filePath = path.join(WORKSPACE_DIR, file);
      const stat = fs.statSync(filePath);
      const content = fs.readFileSync(filePath, 'utf-8');
      const title = extractTitle(content, file);

      const epMatch = file.match(/^第(\d+)集/);
      if (epMatch) {
        const epNum = parseInt(epMatch[1], 10);
        result.episodes.push({
          filename: file,
          epNum,
          title,
          size: stat.size,
          updatedAt: stat.mtime
        });
      } else {
        let typeName = '文档';
        if (file.includes('计划表')) typeName = '剧本写作计划表';
        else if (file.includes('世界观')) typeName = '世界观设定';
        else if (file.includes('角色形象定型手册')) typeName = '角色形象定型手册';
        else if (file.includes('角色多视角三视图人设图')) typeName = '角色多视角三视图人设图';
        else if (file.includes('角色')) typeName = '角色人物网';
        else if (file.includes('排行榜')) typeName = '大模型排行榜';
        else if (file.includes('大纲')) typeName = '第一季大纲摘要';

        result.docs.push({
          filename: file,
          typeName,
          title,
          size: stat.size,
          updatedAt: stat.mtime
        });
      }
    });

    // Parse '分镜头脚本' directory
    if (fs.existsSync(STORYBOARD_DIR)) {
      const sbFiles = fs.readdirSync(STORYBOARD_DIR);
      sbFiles.forEach(file => {
        if (!file.endsWith('.md')) return;

        const filePath = path.join(STORYBOARD_DIR, file);
        const stat = fs.statSync(filePath);
        const content = fs.readFileSync(filePath, 'utf-8');
        const title = extractTitle(content, file);

        const sbMatch = file.match(/^第(\d+)集/);
        if (sbMatch) {
          const epNum = parseInt(sbMatch[1], 10);
          result.storyboards.push({
            filename: file,
            epNum,
            title,
            size: stat.size,
            updatedAt: stat.mtime
          });
        }
      });
    }

    // Parse 'AI画面与视频提示词' directory
    if (fs.existsSync(PROMPT_DIR)) {
      const prFiles = fs.readdirSync(PROMPT_DIR);
      prFiles.forEach(file => {
        if (!file.endsWith('.md')) return;

        const filePath = path.join(PROMPT_DIR, file);
        const stat = fs.statSync(filePath);
        const content = fs.readFileSync(filePath, 'utf-8');
        const title = extractTitle(content, file);

        const prMatch = file.match(/^第(\d+)集/);
        if (prMatch) {
          const epNum = parseInt(prMatch[1], 10);
          result.prompts.push({
            filename: file,
            epNum,
            title,
            size: stat.size,
            updatedAt: stat.mtime
          });
        }
      });
    }

    result.episodes.sort((a, b) => a.epNum - b.epNum);
    result.storyboards.sort((a, b) => a.epNum - b.epNum);
    result.prompts.sort((a, b) => a.epNum - b.epNum);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read specific file
app.get('/api/file/:filename', (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    let filePath = path.join(WORKSPACE_DIR, filename);

    if (filename.includes('分镜头脚本') && fs.existsSync(path.join(STORYBOARD_DIR, filename))) {
      filePath = path.join(STORYBOARD_DIR, filename);
    } else if (filename.includes('AI提示词') && fs.existsSync(path.join(PROMPT_DIR, filename))) {
      filePath = path.join(PROMPT_DIR, filename);
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const raw = fs.readFileSync(filePath, 'utf-8');
    const html = marked.parse(raw);
    const title = extractTitle(raw, filename);

    res.json({
      filename,
      title,
      raw,
      html
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Search across all files
app.get('/api/search', (req, res) => {
  try {
    const query = (req.query.q || '').trim().toLowerCase();
    if (!query) return res.json({ matches: [] });

    const matches = [];

    const searchInDir = (dirPath) => {
      if (!fs.existsSync(dirPath)) return;
      const files = fs.readdirSync(dirPath);
      files.forEach(file => {
        if (!file.endsWith('.md')) return;
        const filePath = path.join(dirPath, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');

        lines.forEach((line, idx) => {
          if (line.toLowerCase().includes(query)) {
            matches.push({
              filename: file,
              lineNum: idx + 1,
              snippet: line.trim()
            });
          }
        });
      });
    };

    searchInDir(WORKSPACE_DIR);
    searchInDir(STORYBOARD_DIR);
    searchInDir(PROMPT_DIR);

    res.json({ matches: matches.slice(0, 50) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const server = app.listen(PORT, () => {
  console.log(`剧本、分镜头、AI提示词与角色三视图预览系统已在 http://localhost:${PORT} 启动！`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const ALT_PORT = 5000;
    console.log(`端口 ${PORT} 被占用，尝试端口 ${ALT_PORT}...`);
    app.listen(ALT_PORT, () => {
      console.log(`剧本、分镜头、AI提示词与角色三视图预览系统已在 http://localhost:${ALT_PORT} 启动！`);
    });
  } else {
    console.error('服务器错误:', err);
  }
});
