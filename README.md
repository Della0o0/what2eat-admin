# What2Eat Admin

What2Eat 管理后台，使用 Vue 3、TypeScript、Vite、Element Plus 和 Pinia。

## 本地运行

```bash
npm install
npm run dev -- --port 5173 --open false
```

开发接口通过 `/dev-api` 转发到 `http://localhost:8080`，配置见 `vite.config.ts`。

```bash
npm run build:prod
npm run build:stage
```

页面标题在 `.env.*` 中设置。项目资源入口为 `src/components/What2Eat`，公共工具为 `src/utils/what2eat.ts`。

## 项目仓库

- 前端：https://github.com/Della0o0/what2eat-admin
- 后端：https://github.com/Della0o0/what2eat-server

保留上游 Git 历史。原始许可与来源见 `LICENSE` 和 `UPSTREAM_NOTICE.md`。
