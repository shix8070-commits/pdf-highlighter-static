#!/bin/bash
# PDF 划线阅读器 V2.0 一键部署脚本
# 使用方法：bash deploy.sh

echo "🚀 开始部署 PDF 划线阅读器 V2.0..."

# 1. 打包文件
cd /root/.openclaw/workspace/pdf-highlighter-static
tar -czf /tmp/pdf-highlighter-v2.tar.gz index.html style.css app.js README.md

echo "✅ 文件打包完成：/tmp/pdf-highlighter-v2.tar.gz"
echo ""
echo "📦 请将此文件上传到 Vercel 或你的静态网站托管平台："
echo "   1. 访问 https://vercel.com"
echo "   2. 点击 'Add New' -> 'Project'"
echo "   3. 选择 'Deploy from ZIP' 或手动上传文件"
echo "   4. 上传 /tmp/pdf-highlighter-v2.tar.gz"
echo ""
echo "🌐 或者，你可以直接访问当前网站（如果已部署）："
echo "   https://pdf-highlighter-static.vercel.app"
echo ""
echo "💡 提示：如果网站已存在，Vercel 会自动检测文件变化并更新。"
