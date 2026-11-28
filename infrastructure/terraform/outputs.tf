output "ec2_instance_id" {
  value = aws_instance.api.id
}

output "ec2_public_ip" {
  value = aws_eip.api.public_ip
}

output "rds_endpoint" {
  value = aws_db_instance.postgres.address
}

output "s3_bucket_arn" {
  value = aws_s3_bucket.vault.arn
}

output "iam_s3_user_arn" {
  value = aws_iam_user.s3_api.arn
}

output "ec2_security_group_id" {
  value = aws_security_group.ec2.id
}

output "rds_security_group_id" {
  value = aws_security_group.rds.id
}
