#!/bin/bash
set -e

echo "=========================================="
echo "  周报管理系统 - Docker 部署脚本"
echo "=========================================="

# 1. 构建前端
echo ""
echo "[1/5] 构建前端静态资源..."
cd frontend
npm run build
cd ..
echo "✓ 前端构建完成"

# 2. 创建数据目录
echo ""
echo "[2/5] 创建数据目录..."
mkdir -p backend/data
echo "✓ 数据目录准备完成"

# 3. 检查 .env 文件
echo ""
echo "[3/5] 检查环境配置..."
if [ ! -f .env ]; then
    echo "⚠  .env 文件不存在，使用默认配置"
fi

# 4. 构建并启动容器
echo ""
echo "[4/5] 构建并启动 Docker 容器..."
docker compose down 2>/dev/null || true
docker compose build
docker compose up -d

echo ""
echo "[5/5] 等待服务启动..."
sleep 10

# 检查服务状态
echo ""
echo "=========================================="
echo "  部署完成！"
echo "=========================================="
echo ""
docker compose ps
echo ""
echo "访问地址: http://服务器IP/weekly/"
echo ""
echo "常用命令:"
echo "  docker compose ps        - 查看服务状态"
echo "  docker compose logs -f   - 查看日志"
echo "  docker compose restart   - 重启服务"
echo "  docker compose down      - 停止服务"
echo ""
