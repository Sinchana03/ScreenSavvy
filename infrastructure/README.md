# ScreenSavvy AWS lab

This deploys one Fargate task with Nginx and Express. API Gateway provides the HTTPS URL and forwards traffic through a VPC link and internal ALB. Atlas stores users, sessions and TMDB cache entries. The task has a public IP for outbound access, with inbound traffic restricted to the ALB.

## Before deploying

1. Create an eligible AWS Free plan account and enable MFA. Confirm service access and remaining credits in Billing. The Free plan ends after six months or when credits run out. Fargate, ALB, API Gateway, public IPv4, ECR and logs have usage charges. Keep the account on the Free plan and delete the lab after use. [AWS Free plan](https://aws.amazon.com/free/) and [supported services](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html).
2. Install Docker with a running Linux engine, PowerShell and AWS CLI v2.32 or later. Sign in with an IAM identity authorized to deploy the stack and pass its ECS execution role. Run `aws login` and `aws sts get-caller-identity`. The identity needs the appropriate deployment permissions and `SignInLocalDevelopmentAccess` for console-based login. Avoid creating root access keys. [AWS CLI login](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html).
3. Create an Atlas Free cluster in the same AWS region as the lab, with a database user limited to the `users` database. Copy the TLS connection string with the database name `users`. Do not choose a paid cluster or enable paid features. [Atlas Free clusters](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).
4. Replace the TMDB credential previously included in `.env.example` through your TMDB account or support. Revoke the old credential. Create two **SecureString** parameters in Systems Manager Parameter Store in the deployment region using the default AWS managed key.

| Parameter | Value |
| --- | --- |
| `/screensavvy/lab/mongo-uri` | Atlas connection string |
| `/screensavvy/lab/tmdb-key` | New TMDB API key |

Use the AWS console to enter secrets so they do not appear in shell history. Never put them in templates or frontend environment variables.

## Deploy

From the project root, run

```powershell
./scripts/Deploy-Lab.ps1 -Region us-east-1
```

The script creates the registry stack, builds and pushes Linux amd64 images, and deploys the application stack. It waits for CloudFormation. While it runs, open a second terminal and run

```powershell
./scripts/Get-LabTaskIp.ps1 -Region us-east-1
```

Retry until the task has an IP. Add the reported `/32` address to the Atlas project IP access list. The backend retries its connection during startup. Do this within the 600-second ECS health grace period. Remove obsolete task addresses from Atlas. Repeat whenever ECS replaces the task, including after deployments. Do not leave Atlas open to all IPs.

The deploy script prints the HTTPS URL when the stack finishes. Test signup, login, watchlists, search, details and page refresh. Check `X-Cache` on authenticated TMDB requests for cache hits and inspect the two CloudWatch log streams. The API uses HTTP-only, Secure, SameSite cookies in AWS. Existing plaintext passwords are upgraded on successful login.

For a task replacement test, stop the task in ECS, obtain its replacement's IP and update Atlas. ECS should start a new task. The single-task lab has downtime during replacement and is unsuitable for production.

## Remove the lab

```powershell
./scripts/Remove-Lab.ps1 -Region us-east-1 -IncludeRegistry
```

The script asks for stack names before deletion. The registry option permanently deletes its images. Without it, ECR storage remains. Review CloudFormation, ECS, EC2 load balancers and public IPs, API Gateway VPC links, ECR and CloudWatch for leftovers. Delete the two SSM parameters and remove the Atlas IP entry when no longer needed. Atlas data and account remain until you delete them. Check AWS Billing and credits after teardown. Stopping a task alone leaves the load balancer running.

## Local development

Copy `.env.example` to `.env`, enter a TMDB key locally and run `docker compose up --build`. Open `http://localhost:3000`. Compose uses a persistent local MongoDB volume and non-Secure cookies for local HTTP only. Run backend tests with `npm --prefix services/user-service test` after installing its dependencies. The tests use mocked storage.

## Troubleshooting

- If the stack stalls, check the ECS service events, task stopped reasons, CloudWatch logs and Atlas IP access list. Confirm the SSM parameters exist in the same region.
- If startup fails with an SSM or KMS error, check the task execution role and use the default SSM key. Custom KMS keys require an additional decrypt grant.
- If the AWS Free plan denies a service, stop and check the supported-services list. Upgrading to a paid plan can incur charges.
- If deployment fails or is interrupted, inspect stack events and run the removal script for any stacks that remain. Check the registry stack separately.
- AWS CLI uses its active profile. Set `AWS_PROFILE` before running scripts if needed. Use the same region and prefix for deployment and removal.
