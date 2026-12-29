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

On an empty database the worker loads the history, runs the blind simulation and publishes the first
forecast. This takes less than a minute.

## Release

1. Merge to `main` and wait for CI to publish the images. Their tag is the commit hash.
2. Put that hash into `newTag` in [`k8s/base/kustomization.yaml`](k8s/base/kustomization.yaml).
3. Run `kubectl apply -k deploy/k8s/base`, then `make smoke URL=https://lottery2day.com`.

To roll back, restore the previous hash and apply again. Migrations only ever add to the schema, so
the previous version keeps working.

## When something is wrong

| Symptom | Where to look |
|---|---|
| No forecast after a draw | `kubectl -n lottery2day logs deploy/worker`: do two sources agree? |
| "The forecast engine is not answering" | `kubectl -n lottery2day get pods -l app=api` and the state of `platform-postgres` |
| Certificate errors | `kubectl -n lottery2day describe certificate lottery2day-tls` |
