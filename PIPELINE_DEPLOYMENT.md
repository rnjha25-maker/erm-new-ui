# React UI deployment

The ERM React UI workflow validates pushes and pull requests. Release-branch pushes publish an image to ECR when the build role is configured. Set `ENABLE_RELEASE_DEPLOY=true` to enable rollout on release-branch pushes. Rollout uses the `erm-deployment` environment approval, if configured. Manual dispatch also supports publishing and optional deployment once the workflow is on the default branch.

## GitHub configuration

Set repository variables `AWS_BUILD_ROLE_ARN` and `AWS_DEPLOY_ROLE_ARN` to IAM roles trusted by GitHub's OIDC provider. The build role needs ECR login and push access to the UI repository. The deploy role needs EKS cluster discovery and Kubernetes access to update and monitor `deployment/erm-react-ui` in namespace `erm`. Configure the IAM trust conditions for the intended repository, branch and environment. The deploy job uses the `erm-deployment` environment subject.

Optional variables are `AWS_REGION` (default `ap-south-1`), `EKS_CLUSTER` (default `erm-eks`) and `ECR_REPOSITORY` (default `erm/erm-react-ui`). Ensure the ECR repository exists and the cluster can pull its images.

The deployment job requires a trusted self-hosted Linux runner labeled `erm-eks`, with AWS CLI and kubectl installed and network access to the EKS endpoint. The cluster currently restricts public endpoint access to a single /32, so standard GitHub-hosted runners cannot be assumed to reach it. Use a runner in the VPC with access to the private endpoint. Restrict this runner to trusted deployment workflows. Validation and image builds use GitHub-hosted runners.

## Release

1. Push the release branch to validate and publish. Configure `ENABLE_RELEASE_DEPLOY` only when ready to roll out on release pushes.
2. Once this workflow exists on the default branch, in Actions run **ERM React UI** on the release branch.
3. Leave **deploy** unchecked to publish only, or select it to deploy after approval.
4. Check rollout status and verify login, organization setup, hierarchy and API calls at https://erm.jisedai.in.

The image uses `/backend` for same-origin API calls. Nginx forwards that prefix to `erm-api-gateway:8080` in the same namespace. This workflow changes only the UI deployment. It does not update the backend, database, DNS or infrastructure.

For rollback, use the previously known good ECR image tag with `kubectl -n erm set image deployment/erm-react-ui ui=<image>` and check rollout status. Reconcile the image tag in the environment's Kustomize overlay before applying that overlay again.
