# ChunkDummy Old_Version_1.0.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-1.x-source.zip`.

### 1.0.0 — From "fake-player chunk loading" to official ticking areas

The request was a Bedrock dummy item like an armor stand wearing copper armor, keeping nearby chunks loaded as if a player idled there. An Add-on cannot create a real networked player; however `world.tickingAreaManager` (available in server API 2.8.0) lets a behavior pack create **real loaded and ticking chunk areas**. So the goal was an appearance-of-a-dummy chunk anchor, not a fake account; no player count or player-specific AFK detection was promised.

Initially a real vanilla armor stand was used to directly obtain the dummy appearance. When scripting equipment on the generated stand, this build returned no `minecraft:equippable` component. The implementation kept the component-first path and added the fallback `entity.runCommand('replaceitem entity @s slot.armor.head 0 minecraft:copper_helmet 1')`, which was verified to equip the copper helmet on screen. The user later said a real armor stand was not strictly required and copying the display model was fine; keeping a native armor stand with a real copper helmet remains closer to vanilla and avoids custom model UV compatibility risk.

Custom items had no simple generic "on use only runs script" component. A `minecraft:entity_placer` experiment made the custom item definition unreliable in this build, so it was replaced by the stable food-trigger workaround: the item has a tiny food component (nutrition 1, saturation 0.1, `can_always_eat:true`), `use_duration:0.1`, `use_animation:eat`; `world.beforeEvents.itemUse` cancels vanilla eating and executes our placement/viewer logic. Do not remove these components from the release — right-click trigger breaks without them. The player receives no actual food effect; the viewer is never consumed.

The first build used radius 3 = 7×7 = 49 chunks per dummy. With ten clustered user dummies the manager's unique `used` stayed low because overlapping ticking areas share chunks; docs suggested overlaps count toward total, but the actual build reported union usage. The implementation therefore relies on runtime `hasCapacity` and actual `chunkCount`; text documents both the intended radius and the non-obvious overlap behavior.
