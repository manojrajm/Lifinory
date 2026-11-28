resource "aws_db_instance" "postgres" {
  identifier              = var.rds_identifier
  engine                  = "postgres"
  engine_version          = "16"
  instance_class          = "db.t4g.micro"
  allocated_storage       = 20
  storage_type            = "gp2"
  storage_encrypted       = true
  db_name                 = var.rds_db_name
  username                = var.rds_username
  password                = var.rds_password
  port                    = 5432
  multi_az                = false
  publicly_accessible     = false
  vpc_security_group_ids  = [aws_security_group.rds.id]
  backup_retention_period = 1
  skip_final_snapshot     = false
  deletion_protection     = false

  lifecycle {
    prevent_destroy = true
    ignore_changes = [
      password,
      engine_version,
      latest_restorable_time,
      final_snapshot_identifier
    ]
  }
}
