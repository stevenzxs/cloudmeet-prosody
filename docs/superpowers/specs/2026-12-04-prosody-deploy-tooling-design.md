# Prosody Docker Release Tooling Design

## Intent

参考 `cloudmeet-jicofo` 为 `cloudmeet-prosody` 增加通用版本分配、Docker 镜像构建发布、可选部署脚本及 `cloudmeet-prosody-help` 技能，使构建产物可供后续服务器部署使用。

## Goals

- 在 `deploy/` 增加校验严格、带测试的三段式数值版本分配器和版本台账。
- 增加手动 GitHub Actions release workflow：仅从 `main` 分配并提交版本，使用仓库现有 `docker/prosody/Dockerfile` 构建镜像，并推送版本化标签到 GHCR。
- 增加显式确认后执行的远程部署脚本及测试；部署仅更新指定服务器上的 Prosody 镜像并重启对应服务。
- 增加 `cloudmeet-prosody-help` skill，负责触发/监控发布并将实际部署交给用户。

## Non-goals / Boundaries

- 本次不改造 Dockerfile 以使用归档在 `prosody/` 或 `jitsi-plugins/` 的源码，不声称镜像已由这些源码构建。
- 不把 JWT、服务密码、gateway 地址、XMPP 域等运行环境配置或密钥烘焙进镜像；这些保持容器运行时配置。
- skill 不连接服务器、不上传文件、不运行部署脚本；用户自行运行脚本并确认后才部署。
- 不因缺少服务器参数而阻止构建或发布。

## Constraints

- 现有 Dockerfile 默认使用 `JITSI_REPO=ghcr.io/jitsi`、`BASE_TAG=latest`；发布 workflow 将显式采用 `JITSI_REPO=ghcr.io/jitsi` 和 `BASE_TAG=stable-11248`，使发布基线符合仓库 README 记载的固定参考版本。
- 镜像发布到 `ghcr.io/stevenzxs/cloudmeet-prosody:<version>`；是否额外发布 `latest` 由 workflow 明确设置，避免未定义可变标签。
- 使用版本台账 `0.0.0` 起始值和增 patch 规则，workflow 使用不取消的并发组。
- 运行配置由容器启动时的 compose/environment 注入，不作为 Docker build args 或 GitHub secrets 传入镜像构建步骤。

## Approaches

1. **发布 GHCR Docker 镜像（选定）**：用当前 Dockerfile 构建并推送版本化镜像，贴合后续部署用途；不改造源码构建链，但继续依赖 Dockerfile 当前下载的 APT、Matrix 和 contrib 组件。
2. **发布源码/ Debian 包归档**：不能直接作为现有 Compose 部署产物，且 Debian 包替换运行时尚未验证，不满足当前发布目标。

## Design

- `deploy/version-ledger.cjs`、`version-ledger.json` 和 Node 测试实现严格校验、版本递增、原子更新。
- `release-prosody.yml` 在 `main` 手动触发：分配并提交版本，Buildx 构建并推送 `ghcr.io/stevenzxs/cloudmeet-prosody:<version>`；使用 `GITHUB_TOKEN` 和 `packages: write`。Docker build 不接收 JWT/服务口令/运行环境参数。
- `deploy/deploy-prosody.sh` 使用 `PROSODY_HOST`、`PROSODY_SSH_USER`、`PROSODY_SERVICE_NAME`、`PROSODY_IMAGE` 和可选 SSH 参数，打印目标并要求确认，再通过 SSH 更新 compose 使用的镜像并重启服务。由于各服务器的 Compose 文件路径/服务名可能不同，脚本需通过明确配置的远端命令或受约束的 compose project 路径实现，不默认猜目录。
- `skills/cloudmeet-prosody-help/SKILL.md` 仅通过 GitHub Actions 工具触发一次并监控同一 run；成功时给出 GHCR 镜像名及用户自行部署说明；不得 SSH 或自动部署。
- Node 测试覆盖版本分配、脚本安全防护、workflow 镜像名/tag/权限/顺序和 skill 的 no-deploy 规则。

## Remaining implementation choice

- 实施前需依据 CloudMeet 服务器现有 Prosody Compose 部署方式，确定部署脚本如何安全地定位并更新镜像；若仓库没有该信息，脚本采用用户显式提供的远端 compose 项目目录与服务名，不内置服务器路径假设。
