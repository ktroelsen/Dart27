# Deploy til Simply (dart27.kaspert.dk)

Push til `main` → CI → grøn → `deploy.yml` bygger og synkroniserer med Web Deploy. **Sync sletter alt på sitet, der ikke er i build'et**, undtagen `App_Data`, `logs` og `.well-known`. Sitet skal derfor være appens eget website med egen mappe.

## Secrets (environment `Production`)

| Secret | Bruges til |
|---|---|
| `SIMPLY_WEBDEPLOY_USERNAME`, `SIMPLY_WEBDEPLOY_PASSWORD` | Web Deploy-login |
| `ADMIN_CODE` | Admin i appen (kun tal er nemmest på telefonen) |
| `ANTHROPIC_API_KEY` | Claude inde i appen: knappen "Spørg Claude" svarer uden GitHub. Oprettes på platform.claude.com og betales pr. brug. Kræver et nyt deploy |
| `CLAUDE_CODE_OAUTH_TOKEN` | Reserven uden API-nøgle: Claude Code i `predict.yml` (`claude setup-token`) |
| `DISPATCH_TOKEN` | Valgfri. Fine-grained GitHub-token kun til dette repo med *Actions: read and write*. Med den starter knappen i appen forudsigelsen direkte; uden åbner den GitHub. |

`SITE` står direkte i workflowet, så `SIMPLY_WEBDEPLOY_SITE` og `_URL` bruges ikke.

## Røgtest

```bash
curl -A "Mozilla/5.0" https://dart27.kaspert.dk/api/health
```
