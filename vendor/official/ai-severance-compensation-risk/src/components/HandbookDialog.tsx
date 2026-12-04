import { DISCLAIMER_SENTENCE, DISCLAIMER_SUPPLEMENT, GUIDE_TEXT, PROTECTED_BAN_HEADLINE } from "../engine/copy";
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, Tabs, TabsContent, TabsList, TabsTrigger } from "./ui";

export function HandbookDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>使用手册</DialogTitle>
            <DialogDescription>按人力资源同事的日常说法写的。计算在这台电脑上完成。</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="outline" size="sm">
              关闭
            </Button>
          </DialogClose>
        </div>
        <Tabs defaultValue="start" className="mt-4">
          <TabsList className="w-full">
            <TabsTrigger value="start">3步上手</TabsTrigger>
            <TabsTrigger value="logic">动态证据链判定逻辑说明</TabsTrigger>
            <TabsTrigger value="city">城市社平工资如何更新</TabsTrigger>
            <TabsTrigger value="faq">常见问题 FAQ</TabsTrigger>
          </TabsList>
          <TabsContent value="start" className="space-y-3 pt-4 text-sm leading-7 text-[#243044]">
            <p>{GUIDE_TEXT}</p>
            <p>第一步，先看页面上方四张卡片：风险判定、仲裁敞口、合规补救成本、可止损省下。案例 A 打开时应当是红色的违法解除，仲裁敞口是 18,000 元。</p>
            <p>第二步，在「单人深度测算」里改解除情形、勾证据、拨保护人员开关。每点一次，卡片和图马上一起变，不用再按计算。</p>
            <p>第三步，右侧可以导出《内部风控测算报告》，也可以点「打印 / 导出 PDF」。人员多的时候，先「📥 下载标准 Excel 模板」，再点「批量导入测算表」，在「智能列映射」里核对列名。预览会列出本次文件的全部行。</p>
          </TabsContent>
          <TabsContent value="logic" className="space-y-3 pt-4 text-sm leading-7 text-[#243044]">
            <p>证据链跟着您选的情形变。带红色「必备」的材料，缺一项，当前方案就按违法解除赔偿金 2N 估算，不再另加代通知金。</p>
            <p>试用期必须有录用条件确认书、不合格考核和送达回证。严重违纪必须有民主程序、员工签收和违纪事实，缺签收就按 2N。</p>
            <p>不能胜任必须先有考核，再有培训或调岗里的至少一项，然后还有一次「仍然不能胜任」的考核。培训和调岗都没有，就是跳步辞退，按 2N。</p>
            <p>客观情况要有变化证据和协商记录。经济性裁员要说明情况、听取意见、向劳动行政部门报告、做优先留用排查。这些程序缺了，按 2N。</p>
            <p>不能胜任、医疗期满、客观情况重大变化、经济性裁员，如果没勾「已提前 30 日书面通知」，在合法路径上另加一个月上月实发工资。这一个月不按三倍社平封顶。协商一致、主动辞职、严重违纪和试用期，不自动加这一笔。切到「医疗期满不能从事工作」时，页面固定提示「需核查医疗补助费」，不自动算出补助金额。</p>
            <p>员工主动辞职是 0。劳动合同到期且公司不续签是 N。这两项不能并成一个选项。</p>
            <p>特殊保护人员默认全不选。前四项是：孕期 / 产期 / 哺乳期（三期女职工）、法定医疗期内、工伤停工留薪期或 1–4 级伤残、在本单位连续工作满 15 年且距法定退休年龄不足 5 年。职业病或医学观察期可以并入第 3 项，也可以用附加开关单独标记，不能拿它替换第 4 项。除严重违纪外，勾选任一项，顶部立刻出现：{PROTECTED_BAN_HEADLINE}并按 2N 评估。</p>
            <p>未签书面合同，并且用工已经满 1 个月，单列「未签书面合同双倍工资差额风险」，从第二个月起算，最多 11 个月。它不因为这次改走协商就消失。</p>
            <p>未休年假按「月薪 ÷ 计薪天数 × 天数 × 200%」。默认计薪天数 21.75，可以在规则里改。</p>
            <p>「通知工会」默认算高风险红线。在规则里关掉之后，缺工会通知只显示琥珀色提醒，不单独升成 2N。</p>
            <p>缴费、加班和谈判情形默认是合规缴纳、没有加班、没有私发、足额个税，所以演示案例金额不变。未缴社保或按最低工资缴、又有本人签字的辞职信时，主动辞职会按第三十八条、第四十六条改成支付 N；没有辞职信时不把违法解除的 2N 降成 N。应补差额只认你填的应缴实缴差额、拖欠工资、押金和加班时长或金额。只选模式、不填数字，风险灯和话术会变，但不编补缴额、工时或处罚。不定时工时不按标准倍率直接算加班费。综合计算工时须经批准，只按填写的超出部分计入。私发工资按合计除以 12 计入平均工资基数，并提示留转账和聊天记录。个税少扣只作为补税和谈判风险，不是行政处罚。调岗降薪未经协商，和不能胜任里的调岗证据不是同一项。书面解除通知仍用证据链里的那一项。竞业补偿要约定、实付和不足月数都填了才算出差额。各地对补缴社保是否由仲裁直接判决、公积金是否走住建渠道、加班费是否计入月工资，并不统一，正式方案请法务复核。本工具不构成正式法律意见。</p>
          </TabsContent>
          <TabsContent value="city" className="space-y-3 pt-4 text-sm leading-7 text-[#243044]">
            <p>点「⚙️ 城市与规则配置」。现在覆盖中国大陆直辖市和全部地级市、地区、自治州、盟，可按省份分组、按城市名搜索，不是只有原来几座热门城市。这些月平均工资都是标明年度和口径的参考值，不是政府部门的实时接口。出正式方案前，请改成当地人社局最新公布的数字。</p>
            <p>北京、上海、深圳、广州、杭州、成都、武汉、南京仍用各自已经标明的市级参考值。其余地级行政区如果没有可靠的市级公布数，会写「暂用本省社平，请在规则里改成当地人社局最新数字」，这是全省 2025 年度全口径月平均工资，不是该市自己公布的数。香港、澳门、台湾如果出现在名单里，会标明不适用内地经济补偿封顶口径。海南省直辖县级市、河南济源、湖北仙桃、潜江、天门、神农架不是地级行政区，不单列；需要时用「新增这座城市」自己填当地数字。</p>
            <p>三倍线永远等于您填的月平均工资乘以 3。平均工资高于这条线，经济补偿才改按三倍计算，并且年限最高 12 年。等于这条线，不封顶，年限也不砍。搜索到某一座后再改年度和月平均工资，不必一次打开全部城市。</p>
            <p>改数字或拨开关后会自动写入本机：开关立刻写入，数字要离开输入框才写入，避免半截数字被存进去。仍可「导出规则(.json)」「导入规则(.json)」「恢复默认」。恢复默认会把出厂参考值写入本机，不是把没写完的数字单独撤回。</p>
            <p>「导出规则(.json)」和「导入规则(.json)」用来把同一套城市数字拷到另一台电脑。导入前请看清年度。</p>
            <p>代通知金和未签合同差额不跟着三倍线往下砍。页面上会单独写明。</p>
          </TabsContent>
          <TabsContent value="faq" className="space-y-4 pt-4 text-sm leading-7 text-[#243044]">
            <div>
              <p className="font-semibold text-[#1E3A5F]">我输入的员工信息和测算数据会被上传吗？</p>
              <p>不会。没有账号，也没有服务器。工资、代号和结果都只在您打开的这个页面里计算。规则如果保存，只写在这台电脑的浏览器里。请不要把带真实姓名和工资的报告发到不受控的聊天工具。</p>
            </div>
            <div>
              <p className="font-semibold text-[#1E3A5F]">为什么一勾选，金额马上变？</p>
              <p>每改一个选项就按同一套规则重算。卡片、色标和图用的是同一个结果，不会先跳出一个过渡数字。</p>
            </div>
            <div>
              <p className="font-semibold text-[#1E3A5F]">高工资为什么有时 2N 不一定比 N+1 更贵？</p>
              <p>经济补偿和赔偿金在超过三倍社平时会封顶，代通知金按上月实发、不封顶。工龄很短时，合法的 N+1 可能高于 2N。这只说明数字，不表示可以去违法解除。</p>
            </div>
            <div>
              <p className="font-semibold text-[#1E3A5F]">案例 A 勾上缺失材料后为什么变成 0？</p>
              <p>试用期证据齐了，依法可以不支付经济补偿。案例甲没有未休年假，也已经签了合同，所以总额归零。如果您自己填了年假或取消了合同，那两笔还会留下。</p>
            </div>
            <div>
              <p className="font-semibold text-[#1E3A5F]">严重违纪时打开了三期，为什么不弹红色禁令？</p>
              <p>严重违反规章制度属于过失性解除，法定保护一般不能单独阻止。证据不齐时，仍然按 2N。</p>
            </div>
            <div>
              <p className="font-semibold text-[#1E3A5F]">批量导入是不是只看前几行？</p>
              <p>不是。点「批量导入测算表」后打开「智能列映射」，预览列出本次文件的全部行，包括填错的行，不是抽样。</p>
            </div>
            <div>
              <p className="font-semibold text-[#1E3A5F]">这份报告能当法律意见吗？</p>
              <p>不能。它是内部风控算术。正式方案请法务或律师结合原件和当地口径复核。</p>
            </div>
            <p className="text-[#6d6256]">{DISCLAIMER_SENTENCE}</p>
            <p className="text-[#6d6256]">{DISCLAIMER_SUPPLEMENT}</p>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
