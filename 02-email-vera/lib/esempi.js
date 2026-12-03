// Email d'esempio per la pagina. Domini .example (riservati, non esistono), persone e IBAN finti.
// Sono le stesse di tests/email: i test controllano che diano il verdetto promesso.
export const ESEMPI = [
  { chiave: 'iban', nome: "La truffa dell'IBAN", atteso: 'truffa', file: 'iban-reply-to.eml', testo: `Delivered-To: contabilita@brotem.example
Received: from mx.brotem.example (mx.brotem.example [192.0.2.80])
        by imap.brotem.example with LMTP; Wed, 2 Dec 2026 15:42:10 +0100
Authentication-Results: mx.brotem.example;
	dkim=pass header.d=fornitorerossi.example header.s=default;
	spf=pass smtp.mailfrom=amministrazione@fornitorerossi.example;
	dmarc=pass (p=none) header.from=fornitorerossi.example
Received: from webmail.fornitorerossi.example (webmail.fornitorerossi.example [203.0.113.9])
        by mx.brotem.example with ESMTPS; Wed, 2 Dec 2026 15:42:08 +0100
From: Forniture Rossi <amministrazione@fornitorerossi.example>
Reply-To: amministrazione.fornitorerossi@gmail.com
To: contabilita@brotem.example
Subject: Variazione coordinate bancarie
Date: Wed, 2 Dec 2026 15:42:01 +0100
MIME-Version: 1.0
Content-Type: text/plain; charset=utf-8
Content-Transfer-Encoding: base64

QnVvbmdpb3JubywKdmkgaW5mb3JtaWFtbyBjaGUgYWJiaWFtbyBjYW1iaWF0byBiYW5jYS4gUGVy
IGkgcHJvc3NpbWkgcGFnYW1lbnRpIHVzYXRlIGlsIG51b3ZvIElCQU4gSVQ2MCBYMDU0IDI4MTEg
MTAxMCAwMDAwIDAxMjMgNDU2LgpJbCBjb250byBwcmVjZWRlbnRlIG5vbiDDqCBwacO5IGF0dGl2
by4gw4ggdXJnZW50ZTogc2FsZGF0ZSBsYSBmYXR0dXJhIGVudHJvIG9nZ2kuCgpBbW1pbmlzdHJh
emlvbmUgRm9ybml0dXJlIFJvc3NpCg==
` },
  { chiave: 'pacco', nome: "Il pacco in giacenza", atteso: 'truffa', file: 'link-mascherati.eml', testo: `Delivered-To: anna.bianchi@gmail.com
Return-Path: <bounce@invii-massivi.example>
Received: from invii-massivi.example (invii-massivi.example [198.51.100.150])
        by mx.google.com with ESMTP id k1si2ejb.2026.12.02.07.20.11
        for <anna.bianchi@gmail.com>;
        Wed, 02 Dec 2026 07:20:11 -0800 (PST)
Authentication-Results: mx.google.com;
       dkim=pass header.i=@invii-massivi.example header.s=k1;
       spf=pass smtp.mailfrom=bounce@invii-massivi.example;
       dmarc=pass (p=NONE) header.from=poste-italiane-verifica.example
From: "Poste Italiane" <notifiche@poste-italiane-verifica.example>
To: anna.bianchi@gmail.com
Subject: =?UTF-8?Q?Il_tuo_pacco_=C3=A8_in_giacenza?=
Date: Wed, 2 Dec 2026 16:20:05 +0100
MIME-Version: 1.0
Content-Type: multipart/alternative; boundary="b1"

--b1
Content-Type: text/plain; charset=utf-8

Il tuo pacco è in giacenza. Paga 1,99 euro per la nuova consegna.
--b1
Content-Type: text/html; charset=utf-8
Content-Transfer-Encoding: base64

PHA+SWwgdHVvIHBhY2NvIMOoIGluIGdpYWNlbnphLjwvcD4KPHA+PGEgaHJlZj0iaHR0cDovLzE5
OC41MS4xMDAuMjMvcG9zdGUvYWNjZXNzbyI+aHR0cHM6Ly93d3cucG9zdGUuaXQvYWNjZWRpPC9h
PjwvcD4KPHA+PGEgaHJlZj0iaHR0cHM6Ly94bi0tcHN0ZS01NWQuZXhhbXBsZS90cmFjY2lhIj5U
cmFjY2lhIGxhIHNwZWRpemlvbmU8L2E+PC9wPgo8cD48YSBocmVmPSJodHRwczovL2JpdC5seS8z
ZXNlbXBpbyI+UGFnYSAxLDk5ICZldXJvOzwvYT48L3A+CjxwPjxhIGhyZWY9Imh0dHBzOi8vd3d3
LnBvc3RlLml0LmNvbnNlZ25lLmV4YW1wbGUvIj53d3cucG9zdGUuaXQ8L2E+PC9wPgo=
--b1--
` },
  { chiave: 'regola', nome: "Un'email in regola", atteso: 'affidabile', file: 'lecita-gmail.eml', testo: `Delivered-To: anna.bianchi@gmail.com
Received: by 2002:a05:6400:1a2b:b0:1c3:abcd:1234 with SMTP id x11csp123456ecq;
        Tue, 1 Dec 2026 09:14:07 -0800 (PST)
X-Received: by 2002:a17:906:1234:b0:9a1:abcd:5678 with SMTP id q20mr1234567ejb.12.1796145247123;
        Tue, 01 Dec 2026 09:14:07 -0800 (PST)
ARC-Seal: i=1; a=rsa-sha256; t=1796145247; cv=none; d=google.com; s=arc-20240605; b=finta
ARC-Authentication-Results: i=1; mx.google.com;
       dkim=pass header.i=@studiobianchi.example header.s=s1 header.b=AbCdEf12;
       spf=pass (google.com: domain of fatture@studiobianchi.example designates 192.0.2.10 as permitted sender) smtp.mailfrom=fatture@studiobianchi.example;
       dmarc=pass (p=QUARANTINE sp=QUARANTINE dis=NONE) header.from=studiobianchi.example
Return-Path: <fatture@studiobianchi.example>
Received: from mail.studiobianchi.example (mail.studiobianchi.example. [192.0.2.10])
        by mx.google.com with ESMTPS id a1si1234567ejb.123.2026.12.01.09.14.06
        for <anna.bianchi@gmail.com>
        (version=TLS1_3 cipher=TLS_AES_256_GCM_SHA384 bits=256/256);
        Tue, 01 Dec 2026 09:14:06 -0800 (PST)
Received-SPF: pass (google.com: domain of fatture@studiobianchi.example designates 192.0.2.10 as permitted sender) client-ip=192.0.2.10;
Authentication-Results: mx.google.com;
       dkim=pass header.i=@studiobianchi.example header.s=s1 header.b=AbCdEf12;
       spf=pass (google.com: domain of fatture@studiobianchi.example designates 192.0.2.10 as permitted sender) smtp.mailfrom=fatture@studiobianchi.example;
       dmarc=pass (p=QUARANTINE sp=QUARANTINE dis=NONE) header.from=studiobianchi.example
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=studiobianchi.example; s=s1;
        h=from:to:subject:date:message-id; bh=finta; b=finta
Received: from [10.0.0.5] (ufficio.studiobianchi.example [198.51.100.7])
        by mail.studiobianchi.example with ESMTPSA id 4ABC123
        for <anna.bianchi@gmail.com>; Tue, 01 Dec 2026 18:14:03 +0100
From: =?UTF-8?Q?Studio_Bianchi_=E2=80=93_Amministrazione?= <fatture@studiobianchi.example>
To: Anna Bianchi <anna.bianchi@gmail.com>
Subject: =?UTF-8?B?RmF0dHVyYSBuLiAxMjQvMjAyNiDigJMgZGljZW1icmU=?=
Date: Tue, 1 Dec 2026 18:14:03 +0100
Message-ID: <abc123@studiobianchi.example>
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="==misto=="

--==misto==
Content-Type: multipart/alternative; boundary="==alt=="

--==alt==
Content-Type: text/plain; charset="UTF-8"
Content-Transfer-Encoding: quoted-printable

Gentile Anna,
in allegato la fattura di dicembre. La trova anche nell'area clienti:
https://www.studiobianchi.example/clienti

Cordiali saluti,
Studio Bianchi =E2=80=93 Amministrazione
--==alt==
Content-Type: text/html; charset="UTF-8"
Content-Transfer-Encoding: quoted-printable

<p>Gentile Anna,<br>in allegato la fattura di dicembre. La trova anche nell'=
<a href=3D"https://www.studiobianchi.example/clienti">area clienti</a>.</p>
<p>Oppure su <a href=3D"https://studiobianchi.example/clienti">www.studiobianchi.example/clienti</a></p>
<p>Cordiali saluti,<br>Studio Bianchi =E2=80=93 Amministrazione</p>
--==alt==--

--==misto==
Content-Type: application/pdf; name="Fattura 124-2026.pdf"
Content-Disposition: attachment; filename="Fattura 124-2026.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjcKJWZpbnRvCg==
--==misto==--
` }
];
