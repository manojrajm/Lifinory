resource "aws_instance" "api" {
  ami                    = var.ec2_ami_id
  instance_type          = var.ec2_instance_type
  key_name               = var.ec2_key_name
  vpc_security_group_ids = [aws_security_group.ec2.id]

  root_block_device {
    volume_type = "gp3"
    volume_size = 25
    encrypted   = true
  }

  tags = {
    Name = var.ec2_instance_name
  }

  lifecycle {
    prevent_destroy = true
    ignore_changes = [
      ami,
      user_data,
      subnet_id,
      associate_public_ip_address
    ]
  }
}

resource "aws_eip" "api" {
  domain = "vpc"

  tags = {
    Name = "${var.ec2_instance_name}-eip"
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_eip_association" "api" {
  instance_id   = aws_instance.api.id
  allocation_id = aws_eip.api.id
}
