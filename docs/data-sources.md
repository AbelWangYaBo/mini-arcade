# 公开数据来源与授权

> 用于「字字成章」题库扩充；生成脚本：`scripts/data/build_idiom_data.mjs`。

| 数据 | 仓库 | 授权 | 用途 |
|---|---|---|---|
| 中华新华字典数据库 | https://github.com/pwxcoo/chinese-xinhua | MIT | `data/idiom.json` 的 31,648 条成语；筛选 4 字、有拼音/释义条目，按词频取前 1,200 条；使用 word / explanation / pinyin |
| 最全中华古诗词数据库 | https://github.com/chinese-poetry/chinese-poetry | MIT | `全唐诗/唐诗三百首.json`；转简体、按 5/7 字句切分，筛选出 285 首（按诗句签名去重，排除重复/明显误署名）；使用 title / author / paragraphs |
| 宋词三百首（同库） | https://github.com/chinese-poetry/chinese-poetry | MIT | 从 `宋词/宋词三百首.json` 取 26 首全篇均为 5/7 言的作品（按 `rhythmic` 作题，`author` 作者，`paragraphs` 切句去标点）；并入诗词题库与飞花令字池 |
| jieba 中文分词词典 | https://github.com/fxsjy/jieba | MIT | 仅用 `dict.txt` 的词频给成语排序（不随项目分发） |
| opencc-js | https://github.com/nk2028/opencc-js | MIT | 仅构建时把繁体唐诗转简体（不进入运行时） |

- 原数据下载到 `.artifacts/data/`（不入库）；生成结果 `src/logic/idiom-data.js` 入库，运行时零外部依赖。
- 成语释义做过去空白、`～` 替换、`◇ × ‖` 等脏符号清洗、取首句、长度截断与去英文等清洗；古诗词只保留 5/7 字句，排除非 BMP 生僻字。
- 原有 189 条手写成语 / 35 首经典诗词保留在最前，生成数据去重后追加；另有 26 首宋词补充（`src/logic/songci-data.js`，`scripts/data/build_songci_data.mjs` 生成）。
- MIT 许可要求保留版权与许可声明；发布时随仓库保留本页链接与上游 LICENSE。
