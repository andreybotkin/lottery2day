# Deployment

The site runs on k3s: two web pods, two API pods and one worker, with a database on the shared
CloudNativePG cluster `platform-postgres`. CI publishes the images, Kustomize describes the rest.

## First installation

Secrets are created by hand and never stored in Git.

```bash
password=$(openssl rand -hex 24)

kubectl -n platform create secret generic lottery2day-db-auth \
  --type=kubernetes.io/basic-auth \
  --from-literal=username=lottery2day --from-literal=password="$password"
kubectl -n platform label secret lottery2day-db-auth cnpg.io/reload=true
kubectl apply -k deploy/k8s/platform

kubectl create namespace lottery2day
kubectl -n lottery2day create secret generic lottery2day-engine \
  --from-literal=LOTTERY2DAY_DATABASE_URL="postgresql+psycopg://lottery2day:$password@platform-postgres-rw.platform:5432/lottery2day?sslmode=require"
kubectl apply -k deploy/k8s/base
```

On an empty database the worker loads the history, runs the blind simulation of every method and publishes the first
forecast. This takes less than a minute.

## Release

1. Merge to `main` and wait for CI to publish the images. Their tag is the commit hash.
2. Run `deploy/release.sh`, which writes that hash into
   [`k8s/base/kustomization.yaml`](k8s/base/kustomization.yaml), and commit the change.
3. Run `kubectl apply -k deploy/k8s/base`, then `make smoke URL=https://lottery2day.com`.

To roll back, run `deploy/release.sh <commit>` with an earlier commit and apply again. Migrations only ever add to the schema, so
the previous version keeps working. The one exception is migration `0002`: do not go back to a version
before `ab9bbc1`, which cannot read the new training runs. See
[ADR 0009](../docs/adr/0009-start-over-once.md).

A release with a new method adds an edition, which makes the next forecast and has its own page at
once ([ADR 0023](../docs/adr/0023-keep-every-model-alive.md)). It must bring a founding network and an
entry in `RELEASED`. If the features of the network change, the champion retires: the worker starts
again from the network in the image and records a new founding run. Versions from before
[ADR 0018](../docs/adr/0018-many-short-looks.md) cannot read such a champion. To go back that far,
first delete the training runs that the newer version added.

## Publish an article

```bash
kubectl -n lottery2day exec -i deploy/worker -- lottery2day article - < article.toml
```

The files in [`data/journal`](../data/journal) show the format. Publishing the same address again
replaces the article. See [ADR 0020](../docs/adr/0020-a-journal-in-the-database.md).

## When something is wrong

| Symptom | Where to look |
|---|---|
| 429 instead of an answer or a page | This address sent more than 30 requests to `/mcp` or `/api`, or opened more than 120 pages, in a minute. If everybody gets it, the ingress no longer sees real addresses: `externalTrafficPolicy` of its service must be `Local`. See [ADR 0024](../docs/adr/0024-a-small-allowance-for-every-address.md) |
| No result after a draw | `kubectl -n lottery2day logs deploy/worker`: which sources are unavailable? It asks all of them every minute from 14:30 in Bangkok |
| No forecast after a draw | `kubectl -n lottery2day logs deploy/worker`: do two sources agree? |
| "The forecast engine is not answering" | `kubectl -n lottery2day get pods -l app=api` and the state of `platform-postgres` |
| Certificate errors | `kubectl -n lottery2day describe certificate lottery2day-tls` |
