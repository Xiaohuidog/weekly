# 周报管理系统

面向团队的周报管理系统，支持按项目填报周报、AI 辅助整理与生成、提交率和工时统计，并可导出为 Word 或 PDF。成员填写和提交当周工作，管理员查看团队汇总、调整汇总内容并导出。

## 功能特性

- **周报填报**：按项目记录工作内容和工时，查看、编辑及提交周报。
- **团队汇总**：按周查看团队提交情况，按项目、人员和时间分析提交率与工时。
- **AI 辅助写作**：通过硅基流动对接模型，润色工作记录、规范表述，辅助整理周报。
- **文档导出**：将周报汇总导出为 Word（`.docx`）或 PDF。
- **项目与成员管理**：支持项目分层、成员账号和角色权限管理。

## 快速开始

本地开发需要 **Node.js 22.12 或更高版本**及 npm。后端使用 SQLite 文件，无需单独安装数据库。AI 功能使用的 API Key 可按需配置。

```bash
git clone https://github.com/Xiaohuidog/weekly.git
cd weekly
cp backend/.env.example backend/.env
```

编辑 `backend/.env`，将 `JWT_SECRET` 替换成随机字符串。可用 `openssl rand -hex 32` 生成。需要 AI 功能时，再填写 `SILICON_FLOW_API_KEY`。

在第一个终端启动后端。

```bash
cd backend
npm ci
npm run dev
```

在第二个终端从仓库根目录启动前端。

```bash
cd frontend
npm ci
npm run dev
```

打开 [http://localhost:5173/weekly/](http://localhost:5173/weekly/)。前端通过 Vite 将 `/api` 请求转发到后端的 `3000` 端口。

### 首次登录

首次初始化数据库时，系统会创建管理员 `laodeng`。临时密码在该次后端启动日志中生成，首次登录后请修改密码。

### 环境变量

| 变量 | 用途 | 本地默认值或设置方式 |
| --- | --- | --- |
| `PORT` | 后端监听端口 | `3000` |
| `JWT_SECRET` | 登录令牌签名密钥 | 设置为随机字符串 |
| `SILICON_FLOW_API_KEY` | 硅基流动 API Key | 使用远程 AI 功能时填写 |
| `AI_MODEL` | AI 模型 | `deepseek-ai/DeepSeek-V4-Flash` |
| `FRONTEND_URL` | 前端来源 | `http://localhost:5173` |
| `CORS_ORIGINS` | 允许跨域访问的来源 | 按需配置，多个来源用逗号分隔 |
| `DATABASE_PATH` | SQLite 数据库文件 | `./data/weekly.db`，相对于后端启动目录 |

## Docker 部署

仓库包含 [Compose 配置](docker-compose.yml)，由 Nginx 提供 `/weekly/` 页面并转发 `/api/` 请求。当前 [后端 Dockerfile](backend/Dockerfile) 使用 Node.js 20，低于锁定依赖的版本要求。构建镜像前，先将基础镜像调整为兼容版本，例如 `node:24-bookworm-slim`。

从仓库根目录执行以下命令。Compose 从根目录 `.env` 读取配置。本地开发的配置文件位于 `backend/.env`。

```bash
npm --prefix frontend ci
npm --prefix frontend run build
cp backend/.env.example .env
```

编辑根目录 `.env`，设置 `JWT_SECRET`，将 `FRONTEND_URL` 和 `CORS_ORIGINS` 设为实际站点来源，例如 `http://localhost`。然后启动服务。

```bash
docker compose up -d --build
docker compose logs backend
```

默认访问 [http://localhost/weekly/](http://localhost/weekly/)。数据库保存在宿主机的 `backend/data/`。当前后端健康检查访问了需要登录的接口，容器可能显示 `unhealthy`。请以页面可访问、能登录并读取周报为准。

## API 接口

| 模块 | 方法与路径 |
| --- | --- |
| 登录与账户 | `POST /api/auth/login`、`GET /api/auth/profile` |
| 项目 | `GET /api/projects` |
| 周报 | `GET /api/reports/my`、`POST /api/reports/submit` |
| 团队汇总与统计 | `GET /api/summary`、`GET /api/stats/overview`（管理员） |
| AI 润色 | `POST /api/ai/polish`、`POST /api/ai/polish-stream` |
| 文档导出 | `GET /api/export/word`、`GET /api/export/pdf` |

完整路由及权限要求见 [后端路由目录](backend/src/routes)。

## 技术栈与项目结构

| 目录 | 技术与用途 |
| --- | --- |
| [`frontend/`](frontend) | Vue 3、Vite、Element Plus、ECharts |
| [`backend/`](backend) | Node.js、Express、SQLite（sql.js）、JWT |
| [`nginx/`](nginx) | 静态资源服务与 API 反向代理 |

## 许可证

MIT。仓库目前尚未附单独的 `LICENSE` 文件。
