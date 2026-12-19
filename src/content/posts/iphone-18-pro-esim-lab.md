---
author: longlin
pubDatetime: 2026-12-19T16:54:00+08:00
modDatetime: 2026-12-19T20:15:00+08:00
title: 实验报告：国行 iPhone 18 Pro 折腾 eSIM 可行性探究
featured: false
draft: false
tags:
  - iPhone
  - eSIM
  - 折腾记录
description: 系统探究国行 iPhone 18 Pro 环境下的 eSIM 折腾路径、踩坑现象与误差分析
---

> 本报告系《现代消费电子折腾与排障实践》课程期末实验记录。

| 项目 | 内容 |
| :--- | :--- |
| **课程名称** | 现代消费电子折腾与排障实践（选修） |
| **实验名称** | 国行 iPhone 18 Pro 环境下 eSIM 配置与通信可行性探究 |
| **实验学院 / 专业** | 果粉信息工程与玄学通信学院 |
| **实验人 / 学号** | longlin / `114514` |
| **实验日期** | 2026 年 12 月 12 日 |
| **实验地点** | 第 3 新东京市 NERV 通信部 404 实验室 |
| **指导教师** | 客服专员、[GestaltX](https://github.com/huami1314/GestaltX) 教授、[LiveContainer](https://github.com/LiveContainer/LiveContainer) 副教授、[SideInstaller](https://github.com/FrizzleM/SideInstaller) 助教 |

> 结论：本次实验在经历「EID 蒸发惊魂」「CUniq 迷宫登录交学费」「移动营业厅自断一臂」与「giffgaff 空白卡死里逃生」四重波折后，最终**圆满达成预期目标**：成功在单台国行 iPhone 18 Pro（`A3715`，iOS 27.0）上集齐了 **5 张海外 eSIM + 1 张国行移动 eSIM + 2 张实体 SIM 卡**（中国联通 & 香港 HahaSIM），实证了国行硬开方案作为多卡“最强完全体”的工程可行性。本次实验总计产生直接经济损耗 `JPY 2,800` 及库存空白实体卡 1 张，均在可承受范围内。

---

## 一、实验目的

1. **掌握**国行 iPhone 18 Pro（`A3715`）在当前系统版本下对实体卡、国行 eSIM 与海外 eSIM 的实际支持情况与软件限制；
2. **熟悉**通过 SideInstaller、LiveContainer 与 GestaltX 搭建免越狱工具链，并修改底层 `MobileGestalt` 关键字段以解锁海外 eSIM 的标准流程；
3. **验证**多国海外 eSIM、国行运营商 eSIM 与双实体 SIM 卡共计 8 张卡全部收束至同一台国行设备的可行性；
4. **培养**在面对 EID 凭空消失、营业厅报错「eSIM 太多」以及迷宫般日本官网登录页时仍能保持情绪稳定的基本工程素养。

---

## 二、实验器材与环境

### 2.1 硬件设备

| 设备类别 | 型号 / 规格 | 备注（版本 / 地区 / 用途） |
| :--- | :--- | :--- |
| **主测终端** | iPhone 18 Pro（国行 / CH/A，型号 `A3715`） | 系统版本：iOS 27.0；卡槽形态：双实体 SIM 卡槽 + eSIM |
| **辅助终端** | iPhone SE 3（美版无锁） | 原 eSIM 宿主设备，用于向主测机迁移现有海外 eSIM 线路 |
| **辅助主机** | Mac 一台（配数据线） | 配合 Xcode 触发主测机隐藏的「开发者模式」开关，并可在访达中核查 EID / IMEI |

### 2.2 核心软件与工具链

| 工具名称 | 开源地址 / 来源 | 实验用途 | 版本 |
| :--- | :--- | :--- | :--- |
| **SideInstaller** | [FrizzleM/SideInstaller](https://github.com/FrizzleM/SideInstaller) | 端侧侧载部署与签名安装 | `v2.5.0` |
| **LiveContainer** | [LiveContainer/LiveContainer](https://github.com/LiveContainer/LiveContainer) | 免越狱 `.ipa` 容器环境，承载未上架应用运行 | `v3.8.0` |
| **GestaltX** | [huami1314/GestaltX](https://github.com/huami1314/GestaltX) | `MobileGestalt` 编辑器，用于修改设备特征标志位 | `v1.1.1` |
| **WireGuard** | App Store | 配置本地回环（Loopback）通道，辅助端侧侧载流程 | — |
| **a-Shell mini** | App Store | iOS 端侧终端环境，用于执行 SideInstaller 官方安装脚本 | — |
| **Xcode** | Mac App Store | 连机编译安装一次测试应用，撬出新系统默认隐藏的「开发者模式」开关 | — |

### 2.3 账号、卡池与耗材

| 类别 | 配置 / 清单 |
| :--- | :--- |
| **Apple ID** | 免费个人 Apple ID（用于侧载自签） |
| **网络环境** | 常规 Wi-Fi + WireGuard 本地回环 |
| **海外 eSIM（5 张）** | 美国 `+1` Saily、日本 `+81` CUniq、英国 `+44` giffgaff、英国 `+44` Vodafone UK、德国 `+49` Vodafone DE（原寄宿于美版 SE 3） |
| **实体 SIM（3 张）** | 中国大陆 `+86` 中国移动、中国大陆 `+86` 中国联通、中国香港 `+852` HahaSIM |
| **实验耗材** | 二维码若干、未激活空白 giffgaff 实体卡 1 张（救命用）、CUniq JP 补换卡费 `JPY 2,800`、7 天签名寿命、以及极其有限的耐心 |

---

## 三、实验原理

### 3.1 eSIM 与 MobileGestalt 控制机制

eSIM（Embedded SIM）基于焊接在主板上的 eUICC 芯片工作，终端通过本地配置助手（LPA）与运营商的 SM-DP+ 服务器交互，远程拉取并写入运营商配置文件（Profile）<sup>[[1]](#ref-1)</sup>。

而在 iOS 内部，硬件能力标识与区域合规策略集中记录在底层 `MobileGestalt` 缓存（`CacheData` / `CacheExtra`）中。系统和基带守护进程（如 `CommCenter`）在判断某项地区敏感功能能否放行时，会直接读取这里的布尔标志位。在 **iOS 27.0 – 27.3 beta 1** 版本窗口内，基于 `worse_query` 的端侧编辑工具（如 **GestaltX**<sup>[[2]](#ref-2)</sup>）可以在不越狱的情况下读取、备份并覆写本机 `MobileGestalt` 缓存中的特定字段。

### 3.2 国行 iPhone 18 Pro 硬件形态与“绿茶”约束

买国行 iPhone 18 Pro 的核心理由很直接：本代国行 **iPhone 18 Pro（型号 `A3715`）** 与同代国行 **iPhone 18 Pro Max（型号 `A3718`）** 均同时拥有 **2 个实体 SIM 卡槽 + eSIM** 的硬件能力，这既区别于前代国行，也有别于所有海外版本。更致命的差异在于国内外 eSIM 的双向兼容性：

| 设备版本 | 实体 SIM 卡槽 | 国行运营商 eSIM | 海外运营商 eSIM | 综合形态评价 |
| :--- | :---: | :---: | :---: | :--- |
| **海外版机型** | 无或单卡 | ❌ 无法支持 | ✅ 原生支持 | 永远写不上国内 eSIM |
| **国行原厂（`A3715` / `A3718`）** | ✅ 双实体 SIM | ✅ 原生支持 | ⚠️ 存在地理与写卡限制 | 硬件底子拉满，软件层上锁 |
| **国行硬开后（本次实验目标）** | ✅ 双实体 SIM | ✅ 原生支持 | ✅ 解除限制、内地可激活 | ==无额外限制的“最强完全体”== |

海外版虽然对海外 eSIM 友好，却始终无法支持中国大陆运营商的 eSIM；而国行版尽管出厂加了地理限制和写卡限制，但由于硬件底子全乎且存在软件“硬开”的可能，一旦捅破软件层这层窗户纸，反而成了兼顾双实体卡、国行 eSIM 与海外 eSIM 的最强完全体。

实现“硬开”的关键，就是 `MobileGestalt` 里这两个代号颇具茶艺气息的布尔字段：

| 字段名 | 默认状态（国行） | 修正目标 | 作用简述 |
| :--- | :---: | :---: | :--- |
| `green-tea` | `true` | `false` | 苹果内部用于标识中国大陆行货专属区域与蜂窝合规策略的核心标志位 |
| `not-green-tea` | `false` | `true` | 与之配对的反向状态标志位 |

在社区的摸索下，只要用 **GestaltX** 把 `green-tea` 改成 `false`、同时把 `not-green-tea` 改成 `true` 并重启让底层策略重载，就能实现==海外 eSIM 功能的强制开启与内地环境下的直接激活==。

---

## 四、实验内容与步骤

### 4.1 实验准备与初始状态检查

国行 iPhone 18 Pro 到货开机后，第一件事不是贴膜，而是火速进「设置 → 通用 → 关于本机」核对固件版本，确认处于 **iOS 27.0**，顺手把系统自动更新关死——毕竟要是半夜偷偷升了级，本次实验就直接提前结题了。

> [!TIP]
> **预习提示**：动手前建议顺手核查并留档本机的 **EID** 与双 **IMEI**。除了在「关于本机」里翻找，直接在拨号键盘输入 `*#06#` 即可弹出识别码页；也可以用数据线连接 Mac，在「访达」选中设备后点击顶部**手机名称下方**的一行小字循环切换查看。

![device-eid-imei](@assets/images/iphone-18-pro-esim-lab/device-eid-imei-masked.jpg "图 4-1 主测机设备识别码（EID 与双 IMEI）核查界面")

### 4.2 实验一：端侧侧载与容器运行环境搭建

既然要装第三方 `.ipa`，第一步得把侧载和容器环境搭起来。本着能省事绝不折腾的原则，我最初打算直接在 App Store 里搜 **LiveContainer**<sup>[[3]](#ref-3)</sup>，结果一搜发现早就下架了，偷懒捷径当场作废。绕了一圈找到开源项目 **[SideInstaller](https://github.com/FrizzleM/SideInstaller)**<sup>[[4]](#ref-4)</sup>，它可以一步到位部署 LiveContainer 与 SideStore 的集成版，于是老老实实照着教程开干。

有一点需要注意：iOS 想要通过命令行装软件必须先开「开发者模式」，而新系统把这个开关默认藏起来了。最省事的撬开方式是在 Mac 上装好 **Xcode**，连线编译安装一次测试应用，「设置 → 隐私与安全性 → 开发者模式」就会乖乖现身。开发者模式就位后，在 App Store 装上 **WireGuard** 和 **a-Shell mini**，按教程配好 WireGuard 本地回环并在 a-Shell mini 里跑一遍安装脚本，整套流程意外顺滑，几乎没遇到什么阻拦就把 **LiveContainer** 装好了，接着再通过侧载把 **GestaltX** 的 `.ipa` 塞进去，工具链宣告齐活。

> [!NOTE]
> **签名约束说明**：免费个人 Apple 账户在这套模式下只能自签 **1 个应用**，且有效期只有 **7 天**。这一块后续还有优化空间，不过超纲了，不在本次实验大纲内。

![installed-tools](@assets/images/iphone-18-pro-esim-lab/installed-tools.jpg "图 4-2 实验一工具链部署完成全家福（WireGuard、a-Shell mini、SideInstaller、GestaltX、LiveContainer）")

### 4.3 实验二：MobileGestalt 关键字段修改与验证

工具链齐活后，打开 **GestaltX** 先对原始 `MobileGestalt` 配置做一次备份（几分钟后这步直接救了我一命），接着把 `green-tea` 改成 `false`、`not-green-tea` 改成 `true`，应用写入并重启。

按理说到这里就该功德圆满了，结果第一次尝试直接翻了个大车。

> [!WARNING]
> **实验异常插曲：EID 与“添加 eSIM”入口双双消失**
>
> 由于新机到手太心急，直接开搞侧载和 GestaltX，**修改前全程压根没点开过「设置 → 蜂窝移动网络」**。结果改完重启进设置一看，不仅「蜂窝移动网络」里的 **“添加 eSIM”入口没了，连 EID 都凭空蒸发了**，当时确实把我吓了一大跳（社区里也有同样中招的难兄难弟<sup>[[5]](#ref-5)</sup>）。
>
> 我一度怀疑自己中奖买了台硬件故障机，甚至慌慌张张跑去苹果官网翻国行支持 eSIM 的说明文档<sup>[[1]](#ref-1)</sup>自我安慰，又连着重启了好几次手机，毫无动静。最后实在没招，用之前存好的 **GestaltX 原始备份**还原了配置，还原后再点进「蜂窝移动网络」等系统把默认选项初始化出来，接着重新修改一次字段，EID 和 eSIM 功能才老老实实留了下来。
>
> ==结论很明确：新机在动 MobileGestalt 之前，务必先备份、再先点开一次「蜂窝移动网络」让系统完成初始化。==

### 4.4 实验三：海外 eSIM 跨机迁移测试

EID 稳住、限制解除后，开始把原来写在**美版无锁 iPhone SE 3** 里的 5 张海外 eSIM 往国行 18 Pro 里搬家。

几张欧洲和北美卡整体还算听话。英国 `+44` 和德国 `+49` 两张 **Vodafone** 是全场最省心的，由于新旧两台机器同为 iOS，直接走系统原生的旧机转移流程就丝滑迁完了；美国 `+1` 的 **Saily** 和英国 `+44` 的 **giffgaff** 则需要各自装上官方 App，在客户端里完成换机转移。这里有个不起眼但极其关键的细节——**giffgaff 迁移前必须先接收短信验证码**，当时随手收了个码就迁过去了，完全没想到这会为下一节的事故埋下沉痛的伏笔。

真正第一个正式暴雷的是日本 `+81` 的 **CUniq（CUniq JP）**。翻出当初的合同和客服工单回复才确认，日本号码的 eSIM 二维码仅支持在同一台设备上激活下载一次且与设备强绑定，想换机只能走**补换卡**流程，当场痛失 **JPY 2,800**。更离谱的是官网的登录逻辑：直接访问 [`https://www.cuniq.jp/login`](https://www.cuniq.jp/login) 走邮箱密码或邮箱验证码会一直报错登录失败，我甚至一度以为号丢了；翻遍历史邮件才挖出 [`https://www.cuniq.jp/ja-login`](https://www.cuniq.jp/ja-login) 这个隐藏入口<sup>[[6]](#ref-6)</sup>，改用**电话号码 + 密码 / 短信验证码**终于登了进去，这才得以在后台提交补换卡。

![cuniq-jp-ticket](@assets/images/iphone-18-pro-esim-lab/cuniq-jp-ticket.png "图 4-3 CUniq JP 客服工单回复：二维码仅限同终端下载一次，换机须提交补换卡")

### 4.5 实验四：国内运营商实体 SIM 转 eSIM 写入

除 CUniq JP 外的海外 eSIM 都迁进来后，手里还剩 3 张实体卡（中国移动 `+86`、中国联通 `+86`、香港 HahaSIM `+852`），但机身只有两个实体卡槽。为了把==全部 8 张卡收束到同一台手机里==，我决定去中国移动线下营业厅把移动实体卡转成国行 eSIM，剩下的联通和 HahaSIM 刚好占满双实体槽。

结果在这里，我犯了本次实验最蠢的一个错。出门前我心里直犯嘀咕，担心改过 `MobileGestalt` 配置会导致营业厅写不上国内 eSIM，于是**画蛇添足地把国行限制又改了回去**。到了柜台才发现，人家写入的方式根本就是看你手机的 **EID** 直接在运营商系统里绑定下发，**和 `MobileGestalt` 改没改配置毫无关系，只要 EID 能正常展示就行**。反倒是自己多此一举改回原厂配置，把国行“最多 2 张 eSIM”的数量上限又唤醒了——现场写移动 eSIM 时，手机死活提示「eSIM 太多，无法写入」。眼看柜台业务卡壳，我被迫当场挥泪把刚才辛辛苦苦迁进来的海外 eSIM 删得只剩 1 张。而被删掉的卡片里正好有 **giffgaff**——前面埋下的伏笔当场引爆，没了原卡就收不到迁移验证码，**giffgaff 直接丢卡**。

> [!CAUTION]
> **血泪实验纪律**：==去国内营业厅办实体转国行 eSIM 之前，千万别把 GestaltX 解锁配置改回原厂！== 营业厅只认 EID，改回原厂不仅纯属多余，还会瞬间触发国行 eSIM 数量上限，逼你在柜台现场自断臂膀。

### 4.6 实验五：异常移除线路的恢复与重构

含泪走出营业厅后，第一时间用 **GestaltX** 重新解除限制，紧接着抢救刚才被迫移除的几张海外 eSIM。

其中 **Vodafone UK** 是本次惨案的唯一幸存者——国行原厂本来就给 2 个 eSIM 槽位，营业厅腾位置时把它留在了手机里和移动凑成一对，全程毫发无损。被删掉的 **Saily** 抢救起来最轻松，改完配置回 App 重新写入，一分钟满血复活。**Vodafone DE** 原本支持用旧二维码重复扫码写入，只是我把当初 eSIM PDF 的打开密码忘得一干二净；好在德国 Vodafone 官网支持邮箱登录，而且专门留了个查询页面 [`https://www.vodafone.de/meinvodafone/services/aktivierungs-confirmation-code`](https://www.vodafone.de/meinvodafone/services/aktivierungs-confirmation-code)<sup>[[7]](#ref-7)</sup>，进去直接就能看到 eSIM 二维码和激活 PIN，算是有惊无险。

最棘手的还是 **giffgaff**：原 eSIM 已被删除，又必须接短信验证码才能转移，号码直接掉进了黑洞。万幸我手里还囤着一张**未激活的空白 giffgaff 实体卡**，于是走了波曲线救国——先把原号码转移写入这张空白实体卡拿回短信收码权，熬过 **24 小时**后再把实体卡重新转回 eSIM。至此，全部 8 张卡终于一个不少地会师成功。

---

## 五、实验数据与结果记录

| 编号 | 运营商 / 归属地 | 卡种 | 最终迁移 / 写入方式 | 踩坑与备注 | 实验结论 |
| :---: | :--- | :---: | :--- | :--- | :---: |
| 1 | 美国 `+1` Saily | eSIM | 官方 App 内迁移 / 重新写入 | 营业厅删卡后重开配置回 App 直接重写，最省心 | ✅ |
| 2 | 日本 `+81` CUniq | eSIM | 官网补换卡重发二维码（`JPY 2,800`） | 二维码绑死单机；`/login` 邮箱登录必败，须走 `/ja-login` 手机号登录 | ✅（含泪） |
| 3 | 英国 `+44` giffgaff | eSIM | App 迁移（需接码）；删卡后借空白实体卡曲线救国 | 营业厅删卡致号码进黑洞；先转入空白实体卡，等 24h 后再转回 eSIM | ✅（死里逃生） |
| 4 | 英国 `+44` Vodafone UK | eSIM | iOS 原生旧机快速转移 | 营业厅删卡时唯一保留下来的海外 eSIM，全程无伤 | ✅ |
| 5 | 德国 `+49` Vodafone DE | eSIM | iOS 原生转移 / 官网找回二维码重写 | 忘记 PDF 密码后经官网专属页找回二维码与激活 PIN | ✅ |
| 6 | 中国大陆 `+86` 中国移动 | 实体转 eSIM | 线下营业厅读取 EID 系统绑定 | 与配置无关；因出发前手欠改回限制触发「eSIM 太多」被迫删卡 | ✅ |
| 7 | 中国大陆 `+86` 中国联通 | 实体卡 | 实体卡槽 1 直插 | 无额外折腾，物理意义上的稳 | ✅ |
| 8 | 中国香港 `+852` HahaSIM | 实体卡 | 实体卡槽 2 直插 | 同上，稳稳占好第二个物理卡槽 | ✅ |

![all-sims-overview](@assets/images/iphone-18-pro-esim-lab/all-sims-overview.jpg "图 5-1 实验终态：8 张电话卡全员会师大合影（双实体 SIM + 1 张国行移动 eSIM + 5 张海外 eSIM）")

---

## 六、误差分析与故障排查

### 6.1 系统误差

- **固件版本窗口误差**：`GestaltX` 依赖的底层能力受限于特定系统版本窗口（`iOS 27.0 – 27.3 beta 1`），一旦手滑升级新系统，实验仪器将直接失去改写能力；
- **苹果签名策略误差**：免费个人 Apple 账户单次仅支持自签 1 个应用且有效期为 7 天，属于苹果官方强加的“仪器周期性失准”；
- **运营商规则差异误差**：海外各家运营商对换机策略极不统一——Vodafone 系对 iOS 极其友好，CUniq JP 靠单次绑定二维码收 `JPY 2,800` 过路费，giffgaff 则把接码验证焊死在迁移前置条件上，稍有不慎便成死锁。

### 6.2 偶然误差

1. **跳过初始化步骤**：新机到手没点开「蜂窝移动网络」就直接改 `MobileGestalt`，险些把自己吓出心脏病；
2. **过度防呆反被误**：去移动营业厅前多此一举改回原厂限制，亲自触发国行 eSIM 数量上限并引爆 giffgaff 丢卡事件；
3. **实验原始资料保管不善**：弄丢了德国 Vodafone eSIM PDF 的打开密码，好在官网给留了后门。

### 6.3 典型故障速查

| 故障现象 | 根因定位 | 排查与解法 |
| :--- | :--- | :--- |
| 修改字段重启后 **EID** 与 **“添加 eSIM”入口**双双消失<sup>[[5]](#ref-5)</sup> | 新机修改前从未点开「蜂窝移动网络」，蜂窝/eSIM 模块尚未初始化 | 用 GestaltX 还原原始备份 → 打开「蜂窝移动网络」刷出默认选项 → 重新修改并重启 |
| CUniq JP 默认页（`cuniq.jp/login`）邮箱登录始终报错 | 日本号码账户走独立登录入口，与常规邮箱页不互通 | 翻开卡邮件，改走 [`cuniq.jp/ja-login`](https://www.cuniq.jp/ja-login)<sup>[[6]](#ref-6)</sup> 用手机号登录并提交补换卡（`JPY 2,800`） |
| 营业厅写国行 eSIM 时反复提示「eSIM 太多，无法写入」 | 提前改回原厂配置唤醒了国行数量上限；实际营业厅只认 EID 绑定 | 保持解锁配置直接进营业厅；若不慎删掉 giffgaff 进黑洞，用空白实体卡承接原号，等 24h 后再转回 eSIM |
| 重扫德国 Vodafone 二维码时忘记 PDF 打开密码 | 年代久远，密码随风而去 | 邮箱登录德国 Vodafone 官网，访问 [`aktivierungs-confirmation-code`](https://www.vodafone.de/meinvodafone/services/aktivierungs-confirmation-code)<sup>[[7]](#ref-7)</sup> 查二维码与 PIN |

---

## 七、思考题

**1. 相比直接买海外版机型，折腾国行 `A3715` / `A3718` 到底图什么？**

答：图的是**全都要**。海外版机型虽然对海外 eSIM 零门槛，但永远写不上国内三大运营商的国行 eSIM，且往往少了双实体卡槽；而国行 `A3715` / `A3718` 硬件底子本身拉满（双实体 SIM + 原生国行 eSIM），只要停在可用版本窗口内解除 `green-tea` 限制，就能同时吃下双实体卡、国行 eSIM 和海外 eSIM，实现真正意义上的“最强完全体”。代价无非是花点心思搭工具链，并且短期内忍住别手滑点 OTA 更新。

**2. 如果后续还要去国内营业厅写国行 eSIM，或者再给这批海外 eSIM 搬家，有哪些铁律？**

答：记住三条就行：动 `MobileGestalt` 前必先备份且新机必先点开一次「蜂窝移动网络」；去营业厅写国行 eSIM **千万别把解锁配置改回原厂**，EID 能显示就能直接写；删任何一张海外 eSIM 之前，务必先查清它重装要不要原卡收验证码（点名批评 giffgaff）或者换机收不收费（点名批评 CUniq JP）。

**3. 免费 Apple 账户“单应用 + 7 天掉签”的限制该如何优化？（选做题）**

答：限于本次实验课时与教学大纲安排，该问题作为课后拓展课题留待下学期继续研究（说人话：反正改完 `MobileGestalt` 字段平时也不需要天天打开 GestaltX，先懒得折腾了）。

---

## 八、参考文献

- <span id="ref-1">`[1]`</span> Apple Inc. 关于在 iPhone 上使用 eSIM[EB/OL]. [Apple 支持](https://support.apple.com/zh-cn/HT212780), `[2026-12-12]`.
- <span id="ref-2">`[2]`</span> huami1314. GestaltX: MobileGestalt editor for iOS[CP/OL]. GitHub, [huami1314/GestaltX](https://github.com/huami1314/GestaltX), `[2026-12-12]`.
- <span id="ref-3">`[3]`</span> LiveContainer Contributors. LiveContainer: Run iOS app without actually installing it[CP/OL]. GitHub, [LiveContainer/LiveContainer](https://github.com/LiveContainer/LiveContainer), `[2026-12-12]`.
- <span id="ref-4">`[4]`</span> FrizzleM. SideInstaller[CP/OL]. GitHub, [FrizzleM/SideInstaller](https://github.com/FrizzleM/SideInstaller), `[2026-12-12]`.
- <span id="ref-5">`[5]`</span> GitHub Community. GestaltX v1.1.1 修改 Apple 内部功能后，EID 和添加 eSIM 入口消失[EB/OL]. GitHub Issues, [huami1314/GestaltX#209](https://github.com/huami1314/GestaltX/issues/209), `[2026-12-12]`.
- <span id="ref-6">`[6]`</span> CUniq Japan. 日本联通商城手机号登录入口[EB/OL]. [cuniq.jp/ja-login](https://www.cuniq.jp/ja-login), `[2026-12-12]`.
- <span id="ref-7">`[7]`</span> Vodafone Deutschland. MeinVodafone eSIM Aktivierungscode & PIN 查询页[EB/OL]. [vodafone.de](https://www.vodafone.de/meinvodafone/services/aktivierungs-confirmation-code), `[2026-12-12]`.
