resource "aws_security_group" "ec2" {
  name        = "lifnory-ec2-sg"
  description = "EC2 API ingress: SSH (restricted), HTTP (80), HTTPS (443); keeps 8085 internal"
  vpc_id      = var.vpc_id

  ingress {
    description = "SSH access from operator IP"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.ssh_allowed_cidr]
  }

  ingress {
    description = "HTTP for Let's Encrypt ACME & HTTPS redirect"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS Nginx reverse proxy"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow outbound traffic (RDS, S3, GHCR, SMTP)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "lifnory-ec2-sg"
  }
}

resource "aws_security_group" "rds" {
  name        = "lifnory-rds-sg"
  description = "RDS PostgreSQL 16 ingress strictly from lifnory-ec2-sg"
  vpc_id      = var.vpc_id

  ingress {
    description     = "PostgreSQL from EC2 API security group only"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.ec2.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "lifnory-rds-sg"
  }
}
