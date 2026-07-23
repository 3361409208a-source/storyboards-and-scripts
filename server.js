const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const app = express();
const PORT = process.env.PORT || 3000;
const WORKSPACE_DIR = __dirname;
const STORYBOARD_DIR = path.join(__dirname, 'storyboards');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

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

// Get metadata of all files (episodes, docs, storyboards)
app.get('/api/files', (req, res) => {
  try {
    const files = fs.readdirSync(WORKSPACE_DIR);
    const result = {
      episodes: [],
      storyboards: [],
      docs: []
    };

    // Parse workspace md files
    files.forEach(file => {
      if (!file.endsWith('.md')) return;

      const filePath = path.join(WORKSPACE_DIR, file);
      const stat = fs.statSync(filePath);
      const content = fs.readFileSync(filePath, 'utf-8');
      const title = extractTitle(content, file);

      const epMatch = file.match(/^episode(\d+)_script\.md$/i);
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
        if (file === 'script_writing_plan.md') typeName = '剧本写作计划表';
        else if (file === 'world_setting.md') typeName = '世界观设定';
        else if (file === 'characters.md') typeName = '角色人物网';
        else if (file === 'leaderboard.md') typeName = '大模型排行榜';
        else if (file === 'season1_outline.md') typeName = '第一季大纲';

        result.docs.push({
          filename: file,
          typeName,
          title,
          size: stat.size,
          updatedAt: stat.mtime
        });
      }
    });

    // Parse storyboards directory
    if (fs.existsSync(STORYBOARD_DIR)) {
      const sbFiles = fs.readdirSync(STORYBOARD_DIR);
      sbFiles.forEach(file => {
        if (!file.endsWith('.md')) return;

        const filePath = path.join(STORYBOARD_DIR, file);
        const stat = fs.statSync(filePath);
        const content = fs.readFileSync(filePath, 'utf-8');
        const title = extractTitle(content, file);

        const sbMatch = file.match(/^storyboard_ep(\d+)\.md$/i);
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

    result.episodes.sort((a, b) => a.epNum - b.epNum);
    result.storyboards.sort((a, b) => a.epNum - b.epNum);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read specific file (support both root and storyboards/)
app.get('/api/file/:filename', (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    let filePath = path.join(WORKSPACE_DIR, filename);

    if (filename.startsWith('storyboard_') && fs.existsSync(path.join(STORYBOARD_DIR, filename))) {
      filePath = path.join(STORYBOARD_DIR, filename);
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

// Search across files
app.get('/api/search', (req, res) => {
  try {
    const query = (req.query.q || '').trim().toLowerCase();
    if (!query) return res.json({ matches: [] });

    const matches = [];

    // Search root files
    const files = fs.readdirSync(WORKSPACE_DIR);
    files.forEach(file => {
      if (!file.endsWith('.md')) return;
      const filePath = path.join(WORKSPACE_DIR, file);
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

    // Search storyboards
    if (fs.existsSync(STORYBOARD_DIR)) {
      const sbFiles = fs.readdirSync(STORYBOARD_DIR);
      sbFiles.forEach(file => {
        if (!file.endsWith('.md')) return;
        const filePath = path.join(STORYBOARD_DIR, file);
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
    }

    res.json({ matches: matches.slice(0, 50) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const server = app.listen(PORT, () => {
  console.log(`剧本与分镜预览系统已在 http://localhost:${PORT} 启动！`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const ALT_PORT = 5000;
    console.log(`端口 ${PORT} 被占用，尝试端口 ${ALT_PORT}...`);
    app.listen(ALT_PORT, () => {
      console.log(`剧本与分镜预览系统已在 http://localhost:${ALT_PORT} 启动！`);
    });
  } else {
    console.error('服务器错误:', err);
  }
});
