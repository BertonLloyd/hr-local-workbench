# 人事本地工作台

工作台外壳、本机主数据、花名册、月度算薪账期，以及已接入的十套工具和两套沙盘。计算和保存都在浏览器里完成，不连接服务器。

包名 `hr-local-workbench@1.0.0`。许可证 MIT，著作权人李维天。

假勤与医疗期、年度调薪、招聘流程、测评结果、人才盘点、文书套打和培训服务期已可在本机使用。

## 本机运行

需要 Node.js 20 或更高版本。

```bash
npm install
npm test
npm run dev
```

开发服务只供本机查看。交付和离线使用请用下面的独立文件，不要把开发地址当成产品入口。

```bash
npm run build
npm run build:standalone
```

- `npm run build` 输出到 `dist/`
- `npm run build:standalone` 输出到 `dist-standalone/`，并复制出 `dist-standalone/HR工作台.html`
- 两个目录互不覆盖
- 用 Chrome 或 Edge 双击 `HR工作台.html`，以本地文件方式打开

`vite.config.ts` 的 `base` 是 `"./"`。表格库使用仓库里的 `vendor/xlsx-0.20.3.tgz`，页面不加载外网脚本。

## 数据

演示沙盒里是虚构的澄湾咨询和三家用工主体，刷新后回到样例，不会写入本机数据库。点「本机正式」才使用这台电脑上的数据库。

城市社保公积金费率和社平工资都是示例，界面上写明了要按当地最新政策修改。

人员关联只走工号。样例里有两名同名的陈予安，工号不同。

## 文档

- 使用说明：`USER_GUIDE.md`
- 迁移包和主数据接口：`docs/换机迁移与主数据接口.md`

## 已在壳内适配的开源沙盘

- https://github.com/BertonLloyd/payroll-sandbox
- https://github.com/BertonLloyd/hr-planning-sandbox

薪酬设计沙盘只做结构和激励测算。确认试算不写入已锁定的月度工资。

## 本版不接入的系统

- https://github.com/BertonLloyd/recruitment-personality-assessment
- https://github.com/BertonLloyd/talent-review-system
