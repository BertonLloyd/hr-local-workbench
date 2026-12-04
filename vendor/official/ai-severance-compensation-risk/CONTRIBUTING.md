# 参与修改

计算全部在 `src/engine/calculate.ts`。改规则时先改 `src/engine/calculate.test.ts`，让预期金额写在测试里，再改实现。不要用一个 0 到 1000 的解析器去读工资或天数。

界面文案使用人力资源和劳动法用语。不要在页面上出现维护者的 GitHub 用户名。维护者的 GitHub 用户名是 BertonLloyd，只写在说明文档里。

表格库使用仓库里的 `vendor/xlsx-0.20.3.tgz`，通过 `package.json` 的 `file:` 引用。不要改成从网站加载脚本。

提交前在本机运行：

```bash
npm test
npm run build
npm run build:standalone
```

单文件页面由 `npm run build:standalone` 生成。日常给同事使用时，交付这个 HTML，而不是让对方启动开发页面。
