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
            <div class="itemContainer" onclick={() => (item as ChecklistItem).checked = !(item as ChecklistItem).checked}>
                <div class="bullet">
                    {#if bullets == "number"}
                        {index+1}.
                    {:else}
                        <input type="checkbox" checked={(item as ChecklistItem).checked} />
                    {/if}
                </div>
                <div class="item" class:strikethrough={(item as ChecklistItem).checked}>
                    {#if bullets == "number"}
                        {item}
                    {:else}
                        {(item as ChecklistItem).data}
                    {/if}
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
    }
    .strikethrough {
        text-decoration: line-through;
        opacity: 0.5;
    }
</style>