interface HeaderProps {
  onLoadHundred: () => void
  onImport: () => void
  onExport: () => void
  onOpenHandbook: () => void
}

export function Header({ onLoadHundred, onImport, onExport, onOpenHandbook }: HeaderProps) {
  const handbook = (
    <button
      type="button"
      className="shrink-0 rounded-full border border-navy/15 bg-white px-2.5 py-1 text-[12px] font-semibold text-navy"
      onClick={onOpenHandbook}
    >
      📖 使用手册
    </button>
  )

  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-2 px-3 py-2 min-[900px]:flex-row min-[900px]:items-center min-[900px]:px-6">
        <div className="flex items-start justify-between gap-2 min-[900px]:flex-1">
          <h1 className="text-[18px] font-bold leading-tight tracking-tight text-navy min-[900px]:text-[22px]">
            AI 年终奖个税避坑与分配沙盘
          </h1>
          <span className="min-[900px]:hidden">{handbook}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="grid flex-1 grid-cols-3 gap-2 min-[900px]:flex">
            <button type="button" className="nav-btn" onClick={onLoadHundred}>
              加载100人演示数据
            </button>
            <button type="button" className="nav-btn" onClick={onImport}>
              导入Excel工资表
            </button>
            <button type="button" className="nav-btn" onClick={onExport}>
              导出优化后方案
            </button>
          </div>
          <span className="hidden min-[900px]:inline-flex">{handbook}</span>
        </div>
      </div>
    </header>
  )
}
