# 节假日三薪与考勤异常核对器

给人事、薪酬同事核对法定节假日三薪、休息日加班和病事假扣款。计算在你自己的浏览器里完成，不需要安装，也不要把工资表传到网上。

## 直接使用

1. 下载单文件网页：`节假日三薪与考勤异常核对器.html`
2. 用 Chrome 或 Edge 双击打开
3. 可以断网使用。考勤和工资只留在这台电脑上

打开后默认已载入 2027 年 2 月春节 30 人演示考勤。首屏异常一句是：发现 6 人异常｜含 4 人春节三薪漏算、2 人月加班超 36h！

详细步骤、算法和字段见 [USER_GUIDE.md](USER_GUIDE.md)。页面里也可点「📖 使用手册」。

## 页面上有什么

- 顶栏标题是「AI 节假日三薪与考勤异常核对器」，旁边是「本地运行 · 考勤工资不出本机」
- 右侧四个按钮：「加载春节30人演示考勤」「导入考勤与薪资表」「📖 使用手册」「⚙️ 考勤规则配置」
- 四张指标卡、部门加班费堆叠图、发加班费和安排调休的对比图、异常排雷表
- 可导出能并进工资表的明细，以及异常员工待确认名单

配色为暖纸色 #F8F6F1、藏青 #1E3A5F、朱红 #D94343、翡翠绿 #1F8A5B、琥珀 #D9822B。

## 给要改代码的同事

包名 `holiday-triple-pay-attendance-checker`，版本 1.0.0。技术栈是 Vite、React、TypeScript、Tailwind CSS、ECharts。表格读取使用随仓库放在 `vendor/xlsx-0.20.3.tgz` 的 SheetJS，`package.json` 用 `file:` 引用，页面运行时不从外网加载表格库。

```bash
npm install
npm test
npm run build
npm run build:standalone
npm run dev
```

`vite.config.ts` 的 `base` 为 `./`。`npm run build:standalone` 会打出一个可以双击打开的 HTML。需要 Node.js 20 或更高版本。

著作权人：李维天  
GitHub 用户名：BertonLloyd

许可见 [LICENSE](LICENSE)，MIT。
