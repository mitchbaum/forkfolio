<script lang="ts">
    type Props = {
        title: string
        items: string[]
        bullets?: "default" | "number"
    }

    let { title, items, bullets = "default" }: Props = $props()
</script>
<div class="container">
    <div class="title">{title}</div>
    <div class="items">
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
    .items {
        max-height: calc(100vh - 59px - 16px - 224px);
        overflow-y: auto;
    }
</style>