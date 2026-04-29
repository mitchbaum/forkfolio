import { Elysia } from "elysia"

const app = new Elysia({ prefix: "share" })
.get('/.well-known/apple-app-site-association', () => {
    return {
        applinks: {
            apps: [],
            details: [{
                appID: "com.mitchbaumgartner.forkfolio",
                paths: ["/recipe/*"]
            }]
        }
    }
})
// 