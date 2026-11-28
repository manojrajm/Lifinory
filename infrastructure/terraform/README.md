# LiFNORY Terraform IaC — Safe Adoption Guide (Existing Live AWS Setup)

All critical stateful resources (`aws_s3_bucket.vault`, `aws_db_instance.postgres`, `aws_instance.api`, `aws_eip.api`) are guarded with **`lifecycle { prevent_destroy = true }`** so Terraform cannot accidentally delete your live production environment.

## Adopt Existing AWS Resources Without Recreating Anything

1. Copy the variable template and fill your live AWS IDs (from EC2 / VPC / RDS Console):
   ```bash
   cd infrastructure/terraform
   cp terraform.tfvars.example terraform.tfvars
   terraform init
   ```

2. Import your existing AWS resources into `terraform.tfstate` (no changes are made to AWS):
   ```bash
   terraform import aws_security_group.ec2 <ec2-sg-id>
   terraform import aws_security_group.rds <rds-sg-id>

   terraform import aws_s3_bucket.vault lifinory-2026-908670680847-ap-southeast-2-an
   terraform import aws_s3_bucket_public_access_block.vault lifinory-2026-908670680847-ap-southeast-2-an
   terraform import aws_s3_bucket_server_side_encryption_configuration.vault lifinory-2026-908670680847-ap-southeast-2-an
   terraform import aws_s3_bucket_cors_configuration.vault lifinory-2026-908670680847-ap-southeast-2-an

   terraform import aws_iam_user.s3_api lifnory-api-s3
   terraform import aws_iam_user_policy.s3_api_least_privilege lifnory-api-s3:lifnory-s3-vault-least-privilege

   terraform import aws_db_instance.postgres lifnory-db
   terraform import aws_instance.api <ec2-instance-id>
   terraform import aws_eip.api <eip-allocation-id>
   terraform import aws_eip_association.api <eip-association-id>
   ```

3. Verify zero drift **before** ever running `apply`:
   ```bash
   terraform plan
   ```
   Confirm `plan` shows **`No changes`** (or only safe in-place tag/policy updates) and **zero `destroy` / `replace` actions**.
