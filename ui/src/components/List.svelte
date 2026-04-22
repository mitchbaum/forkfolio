<script lang="ts">
    type Props = {
        title: string
        items: string[]
        bullets?: "default" | "number"
    }

    let { title, items, bullets = "default" }: Props = $props()
</script>
<div class="container">
    <div class="title regular">{title}</div>
    <div class="items light">
        {#each items as item, index}
            <div class="itemContainer">
                <div class="bullet">
                    {#if bullets == "number"}
                        {index+1}.
                    {:else}
                        <input type="checkbox" />
                    {/if}
                </div>
                <div class="item">{item}</div>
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
        display: flex;
        gap: 6px;
        align-items: flex-start;
    }
    .itemContainer + .itemContainer {
    margin-top: 8px;
}
    
</style>