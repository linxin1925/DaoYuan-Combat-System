# 道渊预设适配

## 双人成行 v12.0——长夏未央

- `双人成行v12.0——长夏未央.json`：用户提供的原版快照，不覆盖。
- `双人成行v12.0——长夏未央-道渊V0.7适配版.json`：可直接导入的适配版。

缝合使用预设自带的 `👍丨自定义思维链` 条目（ID `d02403c9-07df-47fa-b06c-c1ac5743fea3`）：

1. 将 `V0.7/道渊-战斗CoT-通用版.txt` 写入该条目的 `setvar::cot_custom` 内。
2. 同时启用 `prompts` 条目与 `prompt_order` 中对应开关。
3. 不新建游离的 system prompt，不修改原预设的主 CoT、Core、文风或模型档位。
4. `cot_custom` 已由通用 Core 和 GLM Core 消费，切换预设内模型档位时无需重复缝合。

重建命令：

```bash
node tools/adapt-shuangrenchengxing-v12.mjs
```

适配版与原版的预设运行依赖相同。道渊角色卡仍需 TavernHelper；MVU/Zod、战斗脚本、状态栏和正则由角色卡内嵌。本文档不宣称静态检查已代替真实 SillyTavern 导入验收。
