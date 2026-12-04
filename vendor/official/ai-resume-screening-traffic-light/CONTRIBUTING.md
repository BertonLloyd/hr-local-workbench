# 参与修改

版权人：李维天。GitHub 用户名：BertonLloyd。协议见 LICENSE，为 MIT。

## 本地检查

```bash
npm install
npm test
npm run build
npm run build:standalone
```

四条都应该没有报错。`npm test` 覆盖默认 15 份简历的绿灯 4、黄灯 5、红灯 6，以及稳定性红线抓出的 3 人。

## 请保持的约定

- 界面按钮用 `src/content/copy.ts` 里的原文，不要另起一个名字。
- 分组人数和风险人数必须来自 `src/engine/score.ts`，不要在页面上写死。
- 期望月薪、年限、空窗月数不要共用一个过小的上限去截断。
- 表格库只使用 `vendor/xlsx-0.20.3.tgz`，不要改成外部地址。
- 不要提交 `node_modules/`、`dist/`、`dist-standalone/`。
- 新增演示简历请继续脱敏，姓名要能区分不同的人。

## 目录

- `src/engine`：评分、解析、规则，可单测。
- `src/data`：两个默认岗位和 15 份演示简历。
- `src/components`：页面。
- `vendor`：本地表格库。
