variable "aws_region" {
  description = "AWS deployment region"
  type        = string
  default     = "ap-southeast-2"
}

variable "vpc_id" {
  description = "Existing AWS VPC ID hosting EC2 and RDS"
  type        = string
}

variable "s3_bucket_name" {
  description = "Existing private S3 vault bucket name"
  type        = string
  default     = "lifinory-2026-908670680847-ap-southeast-2-an"
}

variable "iam_s3_user_name" {
  description = "Least-privilege IAM user used by lifnory-api for S3 presigning"
  type        = string
  default     = "lifnory-api-s3"
}

variable "rds_identifier" {
  description = "RDS PostgreSQL instance identifier"
  type        = string
  default     = "lifnory-db"
}

variable "rds_db_name" {
  description = "Initial PostgreSQL database name"
  type        = string
  default     = "lifnory"
}

variable "rds_username" {
  description = "PostgreSQL master username"
  type        = string
  default     = "lifnory_app"
}

variable "rds_password" {
  description = "PostgreSQL master password (set in terraform.tfvars; ignored after import)"
  type        = string
  sensitive   = true
  default     = "CHANGE_ME_ONLY_FOR_NEW_PROVISION"
}

variable "ec2_instance_name" {
  description = "EC2 Name tag"
  type        = string
  default     = "lifnory-api-server"
}

variable "ec2_ami_id" {
  description = "Ubuntu AMI ID used for EC2 (ignored on existing imported instance)"
  type        = string
}

variable "ec2_instance_type" {
  description = "EC2 Free-Tier instance type"
  type        = string
  default     = "t3.micro"
}

variable "ec2_key_name" {
  description = "Existing EC2 SSH key pair name"
  type        = string
  default     = "lifnory-ec2-key"
}

variable "ssh_allowed_cidr" {
  description = "CIDR allowed to SSH (port 22) into EC2"
  type        = string
}
