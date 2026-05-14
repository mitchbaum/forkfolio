<script lang="ts">
    type ChecklistItem = { data: string, checked: boolean }
    type Props = {
        title: string
        items: string[] | ChecklistItem[]
        bullets?: "default" | "number"
    }

    let { title, items, bullets = "default" }: Props = $props()

</script>
<div class="container">
    <div class="title regular">{title}</div>
    <div class="items light">
        {#each items as item, index}
            {@const text = bullets == "number" ? item : (item as ChecklistItem).data}
            {@const isSection = text.startsWith("SEC:")}
            {@const displayText = isSection ? text.replace("SEC:", "").trim() : text}
            {@const visibleIndex = items.slice(0, index + 1).filter(i => {
                    const text = bullets == "number" ? i : (i as ChecklistItem).data
                    return !text.startsWith("SEC:")
                }).length
            }
            <div class="itemContainer {isSection ? "oneColumn" : ""}" onclick={() => (item as ChecklistItem).checked = !(item as ChecklistItem).checked}>
                <div class="bullet">
                    {#if bullets == "number"}
                        {#if !isSection}
                            {visibleIndex}.
                        {/if}
                    {:else}
                         {#if !isSection}
                            <input type="checkbox" checked={(item as ChecklistItem).checked} />
                        {/if}
                    {/if}
                </div>
                
                <div class="item {isSection ? "regular" : ""}" class:strikethrough={(item as ChecklistItem).checked}>
                        {displayText}
                </div>
            </div>
        {/each}
    </div>
</div>
<style>
    .container {
        display: grid;
        grid-template-rows: auto auto;
        row-gap: 6px;
    }
    .title {
        font-size: 13pt;
    }
    .itemContainer {
        display: grid;
        grid-template-columns: 17px auto;
        column-gap: 6px;
        padding: 6px;
        cursor: pointer;
    }
    .oneColumn {
        grid-template-columns: auto;
    }
    .strikethrough {
        text-decoration: line-through;
        opacity: 0.5;
    }
</style>