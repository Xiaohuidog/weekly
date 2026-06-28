# 周报管理系统

一个现代化的团队周报管理系统，支持周报撰写、项目管理、统计分析和 AI 辅助写作功能。

## 功能特性

- **周报管理** - 撰写、查看、编辑周报，支持按项目分类
- **项目管理** - 创建、编辑、删除项目，支持层级结构
- **团队管理** - 管理员管理用户账号和权限
- **统计分析** - 周报提交率、工作时长等数据可视化
- **AI 辅助写作** - 基于 DeepSeek V4 模型自动生成周报内容
- **导出功能** - 支持导出为 Word 和 PDF 格式
- **用户认证** - JWT 安全认证，支持角色权限控制

## 技术栈

### 前端
- Vue 3 + Vite
- Element Plus (UI 组件库)
- ECharts (数据可视化)
- Vue Router (路由管理)
- Axios (HTTP 请求)

### 后端
- Node.js + Express
- SQLite (轻量级数据库)
- JWT (身份认证)
- bcryptjs (密码加密)
- docxtemplater / pdfkit (文档导出)
- Silicon Flow API (AI 服务)

### 部署
- Docker + Docker Compose
- Nginx (反向代理)

## 项目结构

```
weekly/
├── backend/          # 后端服务
│   ├── config/       # 配置文件 (数据库、节假日)
│   ├── data/         # 数据库文件
│   ├── src/
│   │   ├── controllers/   # 控制器
│   │   ├── middleware/    # 中间件 (认证、错误处理)
│   │   ├── routes/        # 路由定义
│   │   └── services/      # 业务服务
│   ├── index.js          # 入口文件
│   └── package.json
├── frontend/         # 前端应用
│   ├── src/
│   │   ├── api/          # API 接口封装
│   │   ├── components/   # 公共组件
│   │   ├── router/       # 路由配置
│   │   ├── utils/        # 工具函数
│   │   └── views/        # 页面视图
│   ├── index.html
│   └── package.json
├── nginx/            # Nginx 配置
├── docker-compose.yml
└── .env.example
```

## 快速开始

### 环境要求

- Node.js >= 18
- Docker >= 20
- Docker Compose >= 2

### 开发模式

**后端启动**

```bash
cd backend
npm install
cp .env.example .env
# 编辑 .env 文件，配置 AI API Key
npm run dev
```

**前端启动**

```bash
cd frontend
npm install
npm run dev
```

访问 http://localhost:5173 查看应用。

### Docker 部署

```bash
# 构建前端
cd frontend
npm install
npm run build

# 创建环境变量文件
cp backend/.env.example .env
# 编辑 .env 文件

# 启动服务
docker-compose up -d
```

访问 http://localhost 查看应用。

## 环境变量配置

复制 `.env.example` 并修改配置：

```env
# 后端端口
PORT=3000

# JWT 密钥 (生产环境请使用强随机字符串)
JWT_SECRET=your-strong-secret-key

# Silicon Flow AI API Key
SILICON_FLOW_API_KEY=sk-your-api-key

# AI 模型 (默认使用 DeepSeek V4)
AI_MODEL=deepseek-ai/DeepSeek-V4-Flash

# 前端地址
FRONTEND_URL=http://localhost

# 允许的 CORS 来源
CORS_ORIGINS=http://localhost

# 数据库路径
DATABASE_PATH=./data/weekly.db
```

## API 接口

| 模块 | 路径 | 方法 | 说明 |
|------|------|------|------|
| 认证 | /api/auth/login | POST | 用户登录 |
| 认证 | /api/auth/profile | GET | 获取用户信息 |
| 用户 | /api/users | GET | 获取用户列表 |
| 用户 | /api/users/:id | PUT | 更新用户信息 |
| 项目 | /api/projects | GET/POST | 项目列表/创建 |
| 项目 | /api/projects/:id | PUT/DELETE | 更新/删除项目 |
| 周报 | /api/reports | GET/POST | 周报列表/创建 |
| 周报 | /api/reports/:id | GET/PUT/DELETE | 周报详情/更新/删除 |
| 统计 | /api/stats | GET | 获取统计数据 |
| 汇总 | /api/summary | GET | 周报汇总 |
| AI | /api/ai/generate | POST | AI 生成周报 |
| 导出 | /api/export | POST | 导出文档 |

## 默认账号

系统首次启动时会自动创建管理员账号：

- **用户名**: `laodeng`
- **密码**: 首次启动时生成，查看后端日志获取临时密码

**注意**: 首次登录后请立即修改密码。

## 安全特性

- JWT 令牌认证
- 密码 bcrypt 加密存储
- CORS 跨域安全配置
- XSS、CSRF 防护
- 安全响应头设置
- 管理员权限控制

## 许可证

MIT License