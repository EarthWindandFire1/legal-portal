# 劳动法专题前端同步清单

本次只修改 `legal-portal` 前端，没有修改 Python 后端、RAG 索引、模型文件或接口协议。

## 需要同步给同学的文件

请保持原目录结构，覆盖同名文件：

1. `index.html`
2. `src/App.vue`
3. `src/styles.css`
4. `src/router.ts`
5. `src/views/HomeView.vue`
6. `src/views/SystemView.vue`

本清单文件 `FRONTEND_SYNC_MANIFEST.md` 仅用于记录，可选同步。

## 不需要同步的内容

- `dist/`：构建产物，可在目标电脑重新执行 `npm run build` 生成。
- `node_modules/`：依赖目录，不应复制；目标电脑执行 `npm install`（已有依赖时无需重复安装）。
- `models/`：本次没有改动；纯前端开发和构建不需要模型。
- `rag/`、`rag_round.py`、`rag_backend.py`：本次没有改动。
- `src/services/ragApi.ts`、`src/types/index.ts`、`vite.config.ts`：继续使用原项目文件，本次没有修改。

## 前后端功能对应关系

- `POST /ask`：提交问题和 `session_id`。
- `GET /history`：恢复多轮会话和已有参考资料。
- 页面展示真实返回字段：`classification`、`status`、`rewritten`、`keywords`、`contexts`、`rag_used`、`memory_reused`、`LLM_answer`。
- 页面未加入后端不存在的胜诉率预测、赔偿自动计算、文件上传或线上立案功能。

## 验证结果

已在 `legal-portal` 目录执行 `npm run build`，TypeScript 类型检查和 Vite 生产构建均通过。
