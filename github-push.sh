#!/bin/bash
set -euo pipefail

REPO_URL="github.com/Xiaohuidog/weekly.git"
TOKEN_FILE="doc/github"
BRANCH="${1:-$(git branch --show-current)}"

if [ -z "${BRANCH}" ]; then
  echo "未检测到当前分支，请传入分支名：./github-push.sh <branch>"
  exit 1
fi

if [ ! -f "${TOKEN_FILE}" ]; then
  echo "未找到 GitHub token 文件：${TOKEN_FILE}"
  exit 1
fi

GITHUB_TOKEN="$(sed -n '1p' "${TOKEN_FILE}" | tr -d '[:space:]')"

if [ -z "${GITHUB_TOKEN}" ]; then
  echo "GitHub token 为空：${TOKEN_FILE}"
  exit 1
fi

git push "https://x-access-token:${GITHUB_TOKEN}@${REPO_URL}" "${BRANCH}:${BRANCH}"

# 避免 push URL 被写入 .git/config，upstream 固定回普通 origin。
git config "branch.${BRANCH}.remote" origin
git config "branch.${BRANCH}.merge" "refs/heads/${BRANCH}"

echo "已推送分支：${BRANCH}"
