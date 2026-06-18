FROM node:20-bookworm-slim

WORKDIR /app

# 安装编译依赖（用于 better-sqlite3）
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# 复制 package 文件并安装依赖
COPY package.json package-lock.json* ./

RUN npm install --production

# 复制应用代码
COPY config/ ./config/
COPY src/ ./src/
COPY index.js ./
COPY template.docx ./

# 创建数据目录
RUN mkdir -p /app/data

# 环境变量
ENV PORT=3000
ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "index.js"]
