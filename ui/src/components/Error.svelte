<script lang="ts">

    type Props = {
        message: string
    }

    let { message }: Props = $props()

</script>

<div class="card">
    <div class="error">{message}</div>
</div>

<style>
    .card {
        margin-top: 8px;
        display: grid;
    }
</style>