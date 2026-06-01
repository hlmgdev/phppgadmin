# phpPgAdmin 🐘

>Um fork de compatibilidade e atualização da clássica ferramenta de administração web para PostgreSQL.

[![PHP Version](https://img.shields.io/badge/PHP-8.0%20to%208.5-777BB4?style=for-the-badge&logo=php&logoColor=white)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-9.0%20to%2018-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](#)
[![E2E Testing](https://img.shields.io/badge/Playwright-E2E%20Testing-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](#)
[![Static Analysis](https://img.shields.io/badge/PHPStan-Level%202%20Passed-FF2D20?style=for-the-badge&logo=php&logoColor=white)](#)

Esta ramificação do **phpPgAdmin** foi completamente modernizada e adaptada para garantir máxima estabilidade, segurança e performance nos ambientes modernos de execução.

---

## 🌟 Principais Recursos e Modernizações

* **Compatibilidade Avançada**: Suporte total ao **PHP 8.5** (eliminando propriedades dinâmicas, tratamento robusto de nulos e remoção de lógicas obsoletas como `magic_quotes`).
* **Suporte Estendido do PostgreSQL**: Cadeia dinâmica de drivers descendentes integrada suportando do **PostgreSQL 9.x ao 18** (foco em 15–18; a versão 18 é atendida pela classe base `Postgres`). Conformidade de runtime validada empiricamente em PHP 8.0–8.5 contra PostgreSQL 9.2–18, sem nenhuma deprecation.
* **Suíte de Testes Moderna**: Migração da antiga suíte SimpleTest para **PHPUnit** (Unit + Integration) e **Playwright E2E**. A suíte de integração exercita o driver real contra um PostgreSQL vivo e falha a qualquer deprecation/warning/notice em runtime.
* **Análise Estática**: Base de código sob **PHPStan nível 2** com baseline (`phpstan-baseline.neon`) congelando o legado — só regressão nova quebra o build.

---

## 📋 Requisitos do Sistema

* **Servidor Web**: Apache, Nginx, ou o Servidor Embutido do PHP.
* **PHP**: `>= 8.0` (Recomendado: PHP `8.4` ou `8.5`).
* **PostgreSQL**: Versões de `9.x` até `18.x`.
* **Extensões PHP obrigatórias**: `pg_sql`, `session`, `mbstring`.

---

## 🚀 Guia Clássico de Instalação e Configuração

### 1. Descompactar o Pacote

* **Via terminal (.tar.gz):**
  ```bash
  gunzip phpPgAdmin-*.tar.gz
  tar -xvf phpPgAdmin-*.tar
  ```

* **Via terminal (.zip):**
  ```bash
  unzip phpPgAdmin-*.zip
  ```

Mova o diretório resultante para o diretório raiz de documentos do seu servidor web (ex: `/var/www/html` ou `htdocs`).

---

### 2. Configurar o Acesso ao Banco de Dados

Edite o arquivo de configuração principal localizado em `conf/config.inc.php`:
```bash
nano conf/config.inc.php
```

Configure a conexão para o seu servidor PostgreSQL. Caso precise restaurar a versão limpa original, use:
```bash
cp conf/config.inc.php-dist conf/config.inc.php
```

---

### 3. Habilitar os Monitores de Estatísticas do PostgreSQL

Para visualizar estatísticas de desempenho, índices secundários e saúde das tabelas nas abas internas, certifique-se de que os coletores do PostgreSQL estão habilitados no seu arquivo `postgresql.conf`:

```ini
track_activities = on
track_counts = on
```

---

### 4. Navegar e Acessar via Web Browser

Abra o navegador e acesse a URL mapeada (ex: `http://localhost/phppgadmin` ou `http://localhost:8080`).
* Certifique-se de manter os **Cookies habilitados** no seu navegador para que a autenticação de sessões funcione corretamente.

---

### 5. 🔒 Segurança de Acesso Importante

#### Configuração de Senha
O PostgreSQL, em instalações locais padrão, pode permitir conexões sem senha.
* **Recomendação Forte**: Configure senhas criptografadas (método `scram-sha-256` ou `md5`) para conexões no seu arquivo `pg_hba.conf` e defina uma senha de administração forte.

#### Segurança de Login Extra (`extra_login_security`)
Para sua proteção, o phpPgAdmin vem configurado com segurança máxima por padrão:
* Com a opção `$conf['extra_login_security'] = true`, logins sem senha ou usuários administrativos diretos (`root`, `postgres`, `pgsql`) **serão rejeitados**.
* Depois de garantir que seu PostgreSQL está protegido por senha, desative este recurso em `conf/config.inc.php` para logar com o usuário `postgres`:
  ```php
  $conf['extra_login_security'] = false;
  ```

---

## 📁 Estrutura de Diretórios Clave

```
phppgadmin/
├── classes/             # Classes core e Drivers do Banco de Dados (Postgres74 a Postgres17 + base Postgres p/ 18+)
├── conf/                # Arquivos de Configurações (ex: config.inc.php)
├── help/                # Arquivos de Ajuda e Documentação da Interface
├── lang/                # Arquivos de Idiomas e Tradução Global
├── libraries/           # Bibliotecas de Terceiros e Persistência (ADODB)
├── plugins/             # Extensões e Relatórios do phpPgAdmin
├── tests/               # Ambientes de Qualidade de Software
│   ├── Unit/            # Testes Unitários de Backend (PHPUnit)
│   ├── Integration/     # Testes de runtime contra PostgreSQL vivo (PHPUnit)
│   └── E2E/             # Testes de Navegador Funcionais (Playwright)
└── README.md            # Este guia
```

---

## 🛠️ Suíte de Testes e Validação Técnica

> **Nota:** PHPUnit 13 exige **PHP >= 8.4.1**. O código de produção roda em PHP 8.0+ — a compatibilidade com versões abaixo de 8.4 é validada em runtime, não pela suíte PHPUnit.

### Testes Unitários e de Integração (PHPUnit)
```bash
composer test
```
A suíte **Integration** exercita o driver real contra um PostgreSQL vivo e falha se qualquer deprecation/warning/notice for emitido em runtime. Ela **auto-pula** quando não há banco acessível, mantendo a suíte unitária verde sem servidor. Configure o alvo via variáveis libpq padrão:
```powershell
$env:PGHOST="127.0.0.1"; $env:PGPORT="5432"; $env:PGUSER="postgres"; $env:PGPASSWORD=""; $env:PGDATABASE="postgres"
composer test
```

### Análise Estática (PHPStan nível 2)
```bash
composer phpstan
```
Roda no nível 2 com baseline congelando os erros legados (`phpstan-baseline.neon`): só regressão nova quebra o build. O `--memory-limit=1G` já vem embutido no script `composer`.

### Validação Completa (PHPStan + PHPUnit)
```bash
composer check
```

### Testes Funcionais de Interface (Playwright E2E)

1. **Instalar navegadores**:
   ```bash
   cd tests/E2E
   npx playwright install chromium
   ```

2. **Rodar todos os testes em segundo plano**:
   ```bash
   $env:RUN_E2E_CONNECTED="true"; npx playwright test --project=chromium
   ```

3. **Rodar em modo Visual (Interactive UI)**:
   ```bash
   $env:RUN_E2E_CONNECTED="true"; npx playwright test --project=chromium --ui
   ```

---

## 📦 Como Gerar o ZIP de Distribuição (Release)

Para gerar um pacote `.zip` limpo, otimizado e seguro para distribuição (sem expor configurações de banco locais e dependências de testes/desenvolvimento), execute a seguinte sequência no **PowerShell** na raiz do repositório:

1. **Criar a pasta temporária de empacotamento**:
   ```powershell
   New-Item -ItemType Directory -Force -Path "dist_temp"
   ```

2. **Copiar apenas os diretórios e arquivos de produção**:
   ```powershell
   Copy-Item -Path "classes", "conf", "help", "images", "js", "lang", "libraries", "plugins", "themes", "xloadtree" -Destination "dist_temp" -Recurse -Force
   Copy-Item -Path "*.php", "robots.txt", "composer.json", "composer.lock", "README.md", "LICENSE", "HISTORY", "INSTALL", "BUGS", "FAQ", "TODO", "CREDITS", "DEVELOPERS", "TRANSLATORS" -Destination "dist_temp" -Force
   ```

3. **Remover arquivos de configuração local sensíveis**:
   ```powershell
   Remove-Item -Path "dist_temp/conf/config.inc.php" -Force
   ```

4. **Instalar apenas as dependências de produção otimizadas**:
   ```powershell
   composer install --no-dev --optimize-autoloader --working-dir="dist_temp"
   ```

5. **Compactar a pasta final com a versão correspondente**:
   ```powershell
   Compress-Archive -Path "dist_temp\*" -DestinationPath "phppgadmin-8.0.0.zip" -Force
   ```

6. **Limpar a pasta de trabalho temporária**:
   ```powershell
   Remove-Item -Path "dist_temp" -Recurse -Force
   ```

Essa automação gera o arquivo `phppgadmin-8.0.0.zip` na raiz com segurança, garantindo que o seu repositório de desenvolvimento e os testes fiquem **100% seguros e intactos**.

---

## 📄 Licença e Referências

O phpPgAdmin é distribuído sob a licença **GNU General Public License**.
* Veja o arquivo `LICENSE` para mais detalhes de termos de licença.
* Consulte o arquivo `FAQ` para dúvidas técnicas profundas.
* Consulte o arquivo `CREDITS` e `DEVELOPERS` para histórico da equipe de desenvolvimento.
