import { useEffect, useState } from "react";
import type { Person } from "../types";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";

export function OrgMenu({
  x,
  y,
  canMoveLeft,
  canMoveRight,
  onClose,
  onAddChild,
  onAddSibling,
  onEdit,
  onMoveLeft,
  onMoveRight,
  onDelete,
}: {
  x: number;
  y: number;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onClose: () => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onEdit: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onDelete: () => void;
}) {
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [onClose]);

  const item = "block w-full px-3 py-2 text-left text-sm hover:bg-ink/5";
  return (
    <div
      className="fixed z-50 w-44 overflow-hidden rounded-lg border border-ink/20 bg-paper py-1 shadow-lg"
      style={{ left: Math.min(x, window.innerWidth - 190), top: Math.min(y, window.innerHeight - 280) }}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button type="button" className={item} onClick={onAddChild}>新增下级</button>
      <button type="button" className={item} onClick={onAddSibling}>新增同级</button>
      <button type="button" className={item} onClick={onEdit}>编辑资料</button>
      <button type="button" className={item} disabled={!canMoveLeft} onClick={onMoveLeft}>同级左移</button>
      <button type="button" className={item} disabled={!canMoveRight} onClick={onMoveRight}>同级右移</button>
      <button type="button" className={`${item} text-seal`} onClick={onDelete}>删除</button>
    </div>
  );
}

export function EditPersonDialog({
  person,
  managers,
  onClose,
  onSave,
}: {
  person: Person;
  managers: { id: string; name: string }[];
  onClose: () => void;
  onSave: (patch: { name: string; title: string; dept: string; rank: string; salary: number | null; managerName: string }) => void;
}) {
  const [name, setName] = useState(person.name);
  const [title, setTitle] = useState(person.title);
  const [dept, setDept] = useState(person.dept);
  const [rank, setRank] = useState(person.rank);
  const [salary, setSalary] = useState(person.salary == null ? "" : String(person.salary));
  const [managerName, setManagerName] = useState(person.managerName);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={`编辑 ${person.name}`} description="保存后，人数、层级、幅度和官兵比会按新资料立即重算。">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = salary.trim();
          const parsed = trimmed === "" ? null : Number(trimmed.replace(/[,，]/g, ""));
          if (parsed != null && !Number.isFinite(parsed)) return;
          onSave({ name, title, dept, rank, salary: parsed, managerName });
        }}
      >
        <label className="text-sm">姓名<input className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-paper px-3" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="text-sm">岗位<input className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-paper px-3" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="text-sm">部门<input className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-paper px-3" value={dept} onChange={(event) => setDept(event.target.value)} /></label>
        <label className="text-sm">职级<input className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-paper px-3" value={rank} onChange={(event) => setRank(event.target.value)} /></label>
        <label className="text-sm">月薪（可空）<input className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-paper px-3" value={salary} onChange={(event) => setSalary(event.target.value)} /></label>
        <label className="text-sm">
          汇报对象
          <select className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-paper px-2" value={managerName} onChange={(event) => setManagerName(event.target.value)}>
            <option value="">（最高负责人）</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.name}>{manager.name}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" variant="jade">保存</Button>
          <Button onClick={onClose}>取消</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeletePersonDialog({
  name,
  direct,
  parentName,
  onClose,
  onCascade,
  onReparent,
}: {
  name: string;
  direct: number;
  parentName: string;
  onClose: () => void;
  onCascade: () => void;
  onReparent: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={`删除「${name}」`} description={direct > 0 ? `此人有 ${direct} 名直接下属。请选择下属怎么处理，诊断会按删除后的架构立即重算。` : "删除后，诊断会按剩下的人立即重算。"}>
      <div className="flex flex-wrap gap-2">
        {direct > 0 ? (
          <>
            <Button variant="seal" onClick={onCascade}>下属一并删除</Button>
            <Button variant="jade" onClick={onReparent}>{parentName ? `下属改挂到「${parentName}」` : "下属改为最高负责人"}</Button>
          </>
        ) : (
          <Button variant="seal" onClick={onCascade}>确认删除</Button>
        )}
        <Button onClick={onClose}>取消</Button>
      </div>
      {direct > 0 && !parentName ? <p className="mt-3 text-sm text-ink/70">此人已经是最高负责人。选择改挂后，直接下属不再填写汇报对象。</p> : null}
    </Dialog>
  );
}
