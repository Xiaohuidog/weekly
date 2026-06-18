const fs = require("fs");
let config = fs.readFileSync("/etc/nginx/nginx.conf", "utf8");

const newLocation = `
        # 周报系统前端
        location /weekly/ {
            alias /opt/weekly-report/frontend/dist/;
            index index.html;
            try_files $uri $uri/ /weekly/index.html;
        }

        # 周报系统后端 API
        location /api/ {
            proxy_pass http://127.0.0.1:3000;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 120s;
            proxy_send_timeout 120s;
            proxy_connect_timeout 10s;
        }`;

// 找到 www.hyupco.com server 块中最后一个 location = /50x.html 之前的位置
// 更简单：找到 "server_name  www.hyupco.com hyupco.com;" 之后紧跟着的 root 行，在其后插入
const altPattern = /(server_name  www\.hyupco\.com hyupco\.com;\s*root  \/usr\/share\/nginx\/html;)/;

if (altPattern.test(config)) {
  config = config.replace(altPattern, "$1" + newLocation);
  fs.writeFileSync("/etc/nginx/nginx.conf", config);
  console.log("nginx.conf updated");
} else {
  console.log("FAILED to match pattern, trying manual approach");
  // 查找行号范围
  const lines = config.split("\n");
  let wwwServerStart = -1;
  let wwwServerEnd = -1;
  let braceCount = 0;
  let inServer = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].indexOf("www.hyupco.com hyupco.com") >= 0 && lines[i].indexOf("server_name") >= 0) {
      wwwServerStart = i;
      inServer = true;
      braceCount = 0;
      // 计算当前行的 { 数
    }
    if (inServer) {
      const openCount = (lines[i].match(/\{/g) || []).length;
      const closeCount = (lines[i].match(/\}/g) || []).length;
      braceCount += openCount - closeCount;
      // 当 braceCount 变为 <= 0 时，记录 server 块结束
      if (braceCount <= 0 && wwwServerStart >= 0 && i > wwwServerStart + 2) {
        wwwServerEnd = i;
        break;
      }
    }
  }
  console.log("server block lines: " + wwwServerStart + " to " + wwwServerEnd);
  if (wwwServerEnd > wwwServerStart && wwwServerStart >= 0) {
    // 在该 server 块最后一个 } 之前插入
    lines.splice(wwwServerEnd, 0, newLocation.split("\n").map(l => "        " + l).join("\n"));
    fs.writeFileSync("/etc/nginx/nginx.conf", lines.join("\n"));
    console.log("nginx.conf updated (manual)");
  }
}
