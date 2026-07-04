# 知心陪聊机器人 · 情绪支持智能体

> 期末大作业 —— 基于阿里云通义千问（qwen）大模型的**陪聊机器人**智能体，纯静态前端，部署于 **GitHub Pages**。

一个具备**情绪支持 / 心理陪伴**专业功能的智能体：支持**详细的人格设定**（4 套预设 + 自定义），并内置完善的**隐私数据处理**机制（本地存储、发送前脱敏、无痕模式、一键清除、危机干预提示）。

---

## 一、功能亮点

| 模块 | 说明 |
| --- | --- |
| 专业功能 | 情绪支持与陪伴倾听（非游戏、非娱乐、非日常办公） |
| 大模型 | 阿里云 DashScope 通义千问 `qwen-plus` / `qwen-turbo` / `qwen-max` / `qwen-vl-plus` |
| 人格设定 | 昵称、对用户称呼、性格特质、说话风格、共情强度(1-10)、自定义人设，自动生成 system prompt |
| 隐私处理 | 无自有服务器；数据仅存浏览器；发送前 PII 脱敏；无痕模式；导出/一键清除 |
| 安全兜底 | 危机关键词检测，自动弹出援助热线提示；提示词中要求模型温柔引导求助 |
| 体验 | 流式打字回复、响应式布局、聊天记录本地续接 |

---

## 二、准备大模型 API Key（阿里云百炼/DashScope）

1. 登录[阿里云百炼控制台](https://bailian.console.aliyun.com/)，开通**通义千问**服务。
2. 在「API-KEY」页面创建密钥，形如 `sk-xxxxxxxx`。
3. 打开本应用，在左侧「① 大模型连接」粘贴该 Key、选择模型即可。

> 本应用使用 DashScope 的 **OpenAI 兼容模式** 接口：
> `https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`

---

## 三、部署到 GitHub Pages（免费公网 URL）

```bash
# 1. 新建仓库并推送本目录（companion-bot）内所有文件到仓库根目录
git init
git add .
git commit -m "feat: 陪聊机器人智能体"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

2. 打开仓库 **Settings → Pages**。
3. **Source** 选择 `Deploy from a branch`，**Branch** 选 `main` / 目录 `/ (root)`，保存。
4. 等待 1~2 分钟，访问生成的地址：

   ```
   https://<你的用户名>.github.io/<仓库名>/
   ```

即为可被访问的 Web 服务器 URL。

---

## 四、本地预览

无需构建，任意静态服务器即可：

```bash
# 方式一：Python
python -m http.server 8080
# 浏览器打开 http://localhost:8080

# 方式二：VS Code 安装 "Live Server" 插件后右键 Open with Live Server
```

---

## 五、目录结构

```
companion-bot/
├── index.html     # 页面结构（聊天区 + 人格面板 + 隐私面板）
├── style.css      # 深色系响应式样式
├── app.js         # 交互逻辑：qwen 流式调用、人格、脱敏、危机检测、本地存储
├── PRIVACY.md     # 隐私政策
└── README.md      # 本文件
```

---

## 六、关于跨域（CORS）说明

本应用在浏览器端直接调用 DashScope 接口。若你的网络环境返回跨域错误，可自建一个轻量代理（如 Cloudflare Worker / Vercel Function）转发请求，并将 `app.js` 中的 `API_URL` 改为代理地址即可。核心逻辑无需改动。

---

## 七、免责声明

本智能体仅提供情绪陪伴与倾听，**不能替代专业的心理咨询或医疗诊断**。若你或身边的人处于心理危机，请立即拨打 **心理援助热线 12356** 或 **110 / 120**。
