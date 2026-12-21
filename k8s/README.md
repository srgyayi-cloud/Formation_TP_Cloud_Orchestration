# Déploiement Kubernetes

## Organisation

```
k8s/
├── base/            manifestes communs (PostgreSQL, API, interface) et kustomization.yaml
└── overlays/
    ├── staging/     namespace staging, images GHCR
    └── prod/        namespace prod, 3 réplicas de l'API, ressources plus généreuses
```

- La **base** ne contient ni namespace ni référence GHCR : les images y gardent leur nom court (`reservations-backend`, `reservations-frontend`).
- Chaque **overlay** référence la base, fixe son namespace, remplace les images par leur référence GHCR avec le tag `sha-…`, et ne déclare que ce qui diffère.
- Les ConfigMap sont générées par un `configMapGenerator` : leur nom porte un suffixe calculé à partir de leur contenu.

## Images

Les images sont construites, testées et analysées par Trivy (bloquant sur les vulnérabilités critiques corrigeables) par la CI, puis publiées sur GHCR **depuis `main` uniquement** :

- `ghcr.io/srgyayi-cloud/reservations-backend:sha-<7 caractères du commit>`
- `ghcr.io/srgyayi-cloud/reservations-frontend:sha-<7 caractères du commit>`

Les packages sont publics : le cluster les tire sans identifiant.

## Prérequis

- Cluster kind `reservations`, namespace `staging` (et `prod`).
- Un Secret `db-credentials` (clés `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`) créé à la main dans chaque namespace. Il n'est pas versionné.

## Déployer staging

```powershell
kubectl kustomize k8s/overlays/staging        # aperçu du rendu, sans toucher au cluster
kubectl diff -k k8s/overlays/staging          # comparaison avec l'état du cluster
kubectl apply -k k8s/overlays/staging
kubectl -n staging rollout status deployment/backend
kubectl -n staging rollout status deployment/frontend
```

Sous Windows, `kubectl diff` nécessite un programme `diff` (par exemple celui fourni avec Git, dans `C:\Program Files\Git\usr\bin`).

## Déployer une nouvelle version

1. Fusionner le code dans `main` : la CI publie les images, taguées `sha-<7 caractères du commit de fusion>`.
2. Modifier `newTag` dans `k8s/overlays/staging/kustomization.yaml` (puis dans `prod`), par pull request.
3. Appliquer l'overlay avec `kubectl apply -k`.
4. Vérifier que l'API annonce le bon commit : `/version` renvoie le tag et le commit complet.

Aujourd'hui, la modification du tag et le `kubectl apply` sont faits à la main depuis un poste.

## Points d'attention

- Modifier le StatefulSet `db` redémarre la base, qui n'existe qu'en un exemplaire : l'API est indisponible pendant ce temps.
- Modifier la configuration change le nom de la ConfigMap, donc les Pods de l'API sont remplacés progressivement, sans coupure. Les anciennes ConfigMap restent dans le cluster et sont à supprimer à la main.
- L'overlay `prod` n'a pas encore été déployé.