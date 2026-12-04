import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="p-6 text-sm leading-7 text-[#1E3A5F]">
          页面出现异常。请重新打开这个文件。演示沙盒会回到初始样例，本机正式数据仍留在这台电脑上。
        </p>
      );
    }
    return this.props.children;
  }
}

document.documentElement.lang = "zh-CN";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <Boundary>
      <App />
    </Boundary>,
  );
}
