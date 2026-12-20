<p align="center">
  <img src="https://img.shields.io/badge/Windows-支持-blue?logo=windows" alt="Windows | 支持">
  <img src="https://img.shields.io/badge/本地-工作台-16a34a" alt="本地 | 工作台">
  <img src="https://img.shields.io/badge/AI-MCP%E6%8E%A5%E5%8F%A3-7c3aed" alt="AI | MCP接口">
</p>

<h1 align="center">MaterialsLab</h1>
<p align="center"><b>材料科学可视化工作台</b></p>

---

## ✨ 功能

| 分区 | 内容 |
|------|------|
| 学习 | 12 讲专题讲义与配套小测，覆盖从原子键合到材料失效 |
| 晶体学 | 晶体结构、晶体衍射、晶胞工具、分子对称、晶体点群 |
| 材料 | 材料表征、相变与工艺、强度与失效、扩散与输运 |
| 面板 | 30 个多模型面板，同一主题的模型与观测量并排交互 |
| AI助手 | 顶部星芒按钮唤起浮窗，自动带入当前模型或讲义上下文，可答疑或按平台架构提议新增内容 |

内容覆盖 12 章：原子与化学键合、几何晶体学基础、三维晶体结构与密堆积、晶体衍射与倒易空间、晶体缺陷与位错动力学、热力学和相图、点缺陷与原子扩散、界面、晶界与烧结、凝固与结晶、固态相变与热处理、晶体化学与电化学、材料力学与失效。

---

## 🚀 快速上手

```bash
git clone https://github.com/claudemt/MaterialsLab.git
cd MaterialsLab
install.bat
start.bat
```

`install.bat` 首次联网安装依赖。缺少 Node.js 24.22.3 或更高版本时会准备便携运行环境。安装完成后可离线使用，`start.bat` 会打开浏览器。默认使用 `http://127.0.0.1:8000/`，重复启动会先关闭旧的本项目服务；端口被其他程序占用时会提示先关闭。

---

## 📚 延伸阅读

- [使用说明](app/web/guide.html)
- [讲义总览](app/web/docs.html)
- [符号与坐标约定](app/web/docs/02-crystallography.html)
- [倒易空间与 Brillouin 区](app/web/docs/04-diffraction.html)
- [点群与空间群](app/web/docs/02-crystallography.html)

---

## 🤝 贡献

模型画错了、推导有漏、或者想补一章内容，都欢迎提 Issue 与 PR。

---

<p align="center">
  <b>如果这个项目对你有帮助，欢迎 ⭐ Star ⭐ 让更多人看到</b>
</p>
