#!/bin/bash
set -e

# ==================== 配置参数 ====================
ECS_IP="47.111.150.110"        # 服务器公网IP
ECS_USER="root"                 # SSH用户名
ECS_PASSWORD="Huihui#18"      # SSH密码
PROJECT_NAME="weekly-report"    # 项目名称（用于隔离）
REMOTE_DIR="/opt/apps/${PROJECT_NAME}"  # 部署目录
BACKEND_PORT="3001"             # 后端端口（避免冲突）
DOMAIN="www.hyupco.com"         # 域名
SUB_PATH="/weekly"              # 子路径

# 从 AccessKey.csv 读取密钥
ACCESS_KEY_ID=$(sed -n '2p' AccessKey.csv | cut -d',' -f1)
ACCESS_KEY_SECRET=$(sed -n '2p' AccessKey.csv | cut -d',' -f2)

# ==================== 颜色输出 ====================
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info() { echo -e "${YELLOW}[INFO]${NC} $1"; }
success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# SSH命令封装（支持密码登录）
SSH_CMD="sshpass -p '${ECS_PASSWORD}' ssh -o StrictHostKeyChecking=no ${ECS_USER}@${ECS_IP}"
SCP_CMD="sshpass -p '${ECS_PASSWORD}' scp -o StrictHostKeyChecking=no"

# ==================== 前置检查 ====================
info "检查配置..."
[ -z "$ECS_IP" ] && error "请设置 ECS_IP 参数"
[ -z "$ACCESS_KEY_ID" ] && error "未找到 AccessKey ID"
[ -z "$ACCESS_KEY_SECRET" ] && error "未找到 AccessKey Secret"

# ==================== 前端重新打包（支持子路径）====================
info "重新打包前端（支持子路径 ${SUB_PATH}）..."
cd frontend && npm run build && cd ..

# ==================== 准备后端源码包 ====================
info "准备后端源码..."
cd backend
# 排除 node_modules，只上传必要文件
tar --exclude='node_modules' --exclude='.git' --exclude='*.log' -czf /tmp/backend.tar.gz .
cd ..

# ==================== 上传代码 ====================
info "创建远端目录..."
eval $SSH_CMD "mkdir -p ${REMOTE_DIR}/backend ${REMOTE_DIR}/frontend"

info "上传后端源码..."
$SCP_CMD /tmp/backend.tar.gz ${ECS_USER}@${ECS_IP}:${REMOTE_DIR}/backend.tar.gz

info "上传前端静态文件..."
$SCP_CMD -r frontend/dist/ ${ECS_USER}@${ECS_IP}:${REMOTE_DIR}/frontend/

# ==================== 远端部署 ====================
info "远端解压并安装依赖..."
eval $SSH_CMD << 'EOF'
set -e

cd ${REMOTE_DIR}/backend
tar -xzf backend.tar.gz
rm backend.tar.gz

# 安装依赖
npm install --production

# 创建 .env 配置（隔离现有配置）
cat > .env << ENVEOF
PORT=${BACKEND_PORT}
JWT_SECRET=$(cat /dev/urandom | tr -dc 'a-zA-Z0-9' | fold -w 32 | head -n 1)
SILICON_FLOW_API_KEY=${ACCESS_KEY_SECRET}
FRONTEND_URL=https://${DOMAIN}${SUB_PATH}
DATABASE_PATH=${REMOTE_DIR}/backend/data/weekly.db
ENVEOF

# 创建数据目录
mkdir -p data

# 安装 PM2（如果未安装）
if ! command -v pm2 &> /dev/null; then
    npm install -g pm2
    pm2 startup
fi

# 启动后端服务（使用项目名隔离）
pm2 delete ${PROJECT_NAME}-backend 2>/dev/null || true
pm2 start index.js --name ${PROJECT_NAME}-backend

# 保存 PM2 配置
pm2 save
EOF

# ==================== Nginx 配置（支持子路径）====================
info "配置 Nginx（子路径 ${SUB_PATH}）..."
eval $SSH_CMD << 'EOF'
# 创建独立配置文件（不影响现有站点）
cat > /etc/nginx/conf.d/${PROJECT_NAME}.conf << NGINXEOF
server {
    listen 80;
    server_name ${DOMAIN};

    # 前端静态资源（子路径）
    location ${SUB_PATH}/ {
        alias ${REMOTE_DIR}/frontend/dist/;
        index index.html;
        try_files $uri $uri/ ${SUB_PATH}/index.html;
    }

    # API 反向代理
    location /api/ {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 60s;
    }
}
NGINXEOF

# 测试配置并重启
nginx -t && systemctl reload nginx
EOF

# 清理本地临时文件
rm -f /tmp/backend.tar.gz

success "部署完成！"
echo ""
echo "访问地址: https://${DOMAIN}${SUB_PATH}"
echo "PM2 服务名: ${PROJECT_NAME}-backend"
echo "部署目录: ${REMOTE_DIR}"
echo ""
echo "常用命令:"
echo "  查看状态: pm2 status"
echo "  查看日志: pm2 logs ${PROJECT_NAME}-backend"
echo "  重启服务: pm2 restart ${PROJECT_NAME}-backend"
