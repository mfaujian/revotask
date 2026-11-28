# Postman verification of the deployed API (T-VER-02)

| File | Content |
| --- | --- |
| `revotask.postman_collection.json` | Postman v2.1 collection: a folder per blueprint, the health check, and the DELETE routes on disposable data. Every request tests its status code and envelope. |
| `revotask.postman_environment.json` | `baseUrl` and `token`, placeholders only |
| `postman-run-results.json` | The real run, one request and response per entry. Headers, cookies and environment values are omitted; passwords and tokens are redacted. |
| `newman-console.txt` | Console output of the same run |

Result: 49 requests and 125 assertions, none failed. The run covers all 26 routes (method and
path), the comment outcomes 201, 400, 401 and 403, the ordering cases with 400 and 409, and
assignment by `assignee_email`.

**Runner.** The run used [Newman](https://github.com/postmanlabs/newman), Postman's command-line
collection runner, which works locally. The Postman desktop application was not used, and the
screenshots `docs/screenshots/01` to `04` show Newman's console output, not the Postman window.

**To repeat it**, import both files into Postman and set `baseUrl`, or run:

```bash
npx newman@6 run revotask.postman_collection.json -e revotask.postman_environment.json \
  --env-var baseUrl=https://revotask-api-production.up.railway.app/api
```

Each run creates two synthetic accounts (`postman-…@example.test`) and boards named `[TEST] …`.
Their password is generated at run time. The DELETE requests act only on objects that the same
run created for that purpose.
