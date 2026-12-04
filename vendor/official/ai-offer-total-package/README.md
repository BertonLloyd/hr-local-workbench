# AI 岗位定薪与 Offer 总包测算器

## 给人事同事：不用安装，双击就能用

1. 下载「岗位定薪与Offer总包测算器.html」这一个文件。
2. 用 Chrome 或 Edge 双击打开。
3. 可以断网使用，也不需要登录。算出来的薪资只留在你自己的电脑里。

打开后默认已载入演示案例 1。右上角是四个按钮：「加载高反差谈薪案例」「导入团队薪资基准」「📖 使用手册」「⚙️ 规则配置」。使用手册有四个标签：3步上手、上市公司 RSU 与初创期权参数怎么填、防倒挂谈薪思路、常见问题 FAQ。逐步说明见 [USER_GUIDE.md](USER_GUIDE.md)。

## 这个工具做什么

给招聘和薪酬同事准备一份 Offer：现金与福利、上市公司的限制性股票(RSU)、初创公司的期权和退出倍数，以及同岗月薪会不会倒挂。三套底牌是「方案 A · 稳健高现金版」「方案 B · 现金+签约奖防倒挂版」「方案 C · 高股权高杠杆版」。页面上的数字来自同一套公式。

企业模式有三种：「传统/成长型企业」「上市公司(含RSU)」「初创公司(含期权)」。

## 给要改代码的同事

著作权人是李维天。GitHub 用户名是 BertonLloyd。

需要 Node.js 20 或更高版本。

```bash
npm install
npm test
npm run dev
npm run build
npm run build:standalone
```

`npm run dev` 会在终端里打印本机地址，用那个地址打开即可。`npm run build:standalone` 会在 `dist-standalone/index.html` 生成一个可以双击打开的单文件页面。

表格读写使用工程里的 `vendor/xlsx-0.20.3.tgz`，`package.json` 用 `file:` 引用。页面不会从内容分发网络加载表格库。该压缩包本身使用 Apache-2.0；本工具的代码使用 MIT，见 [LICENSE](LICENSE)。
