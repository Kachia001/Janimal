import { Injectable } from '@nestjs/common'
import nodemailer from 'nodemailer'
import { InfrastructureError } from '../../../common/errors/app-error'

@Injectable()
export class ResetMailer {
  ensureConfigured() {
    if (!process.env.SMTP_URL || !process.env.SMTP_FROM)
      throw new InfrastructureError('DEPENDENCY_UNAVAILABLE')
  }

  async send(email: string, token: string, purpose: 'reset' | 'signup' = 'reset') {
    const transport = nodemailer.createTransport(process.env.SMTP_URL!)
    await transport.sendMail({
      from: process.env.SMTP_FROM,
      to: { name: '', address: email },
      subject:
        purpose === 'signup'
          ? '포근 동물보호센터 회원가입 인증 코드'
          : '동물보호센터 비밀번호 재설정',
      text:
        '아래 코드는 15분 동안 한 번만 사용할 수 있습니다. 직접 요청하지 않으셨다면 무시해 주세요.\n\n' +
        token,
    })
  }
}
