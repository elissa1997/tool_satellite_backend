FROM node:20-alpine

# 换国内源，解决 apk 卡死问题
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.tuna.tsinghua.edu.cn/g' /etc/apk/repositories && \
    apk update && \
    apk add --no-cache tzdata curl && \
    ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --production

COPY src ./src
COPY crontab /etc/crontabs/root

RUN mkdir -p /data/remoteSensing

ENV DATA_DIR=/data/remoteSensing
ENV NODE_ENV=production

CMD ["crond", "-f", "-l", "2"]
