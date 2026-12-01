# 抖音弹幕关键词屏蔽

安装 Tampermonkey 扩展后，打开[脚本安装链接](https://raw.githubusercontent.com/liuye1374/douyin-danmu-keyword-filter/main/douyin-danmu-keyword-filter.user.js)，在提示页确认安装或更新。

如果安装链接无法打开，可从 [GitHub 源码](douyin-danmu-keyword-filter.user.js)复制完整脚本，在 Tampermonkey 的编辑器中粘贴并保存。已有旧版时，请在原条目中覆盖代码，以沿用之前的设置。

## 使用方法

打开抖音网页版，在 Tampermonkey 菜单中选择「设置弹幕屏蔽关键词」，填写规则后保存。

- **包含关键词**匹配弹幕任意位置的内容。每行一项，也可以使用逗号分隔。
- **精准屏蔽**匹配整条弹幕。每行一项。
- **重复屏蔽**匹配整条由同一项连续出现一次或多次组成的弹幕。例如，填写 `接` 可匹配 `接` 和 `接接接`。每行一项。

规则适用于网页视频弹幕。匹配时忽略英文字母大小写，并统一全角和半角字符。
