# Ambiente com 2 máquinas – Cog Solutions

Este documento registra como a solução foi separada em duas máquinas Linux,
simulando um ambiente real. Ele serve de base para o **Manual de Instalação** e
para a **GMUD**.

> As senhas **não** ficam neste documento nem no GitHub. Elas ficam só nos
> arquivos `.env` da Máquina 2 e com o responsável pelo banco.

## 1. Visão geral

```
 Arduino Uno ──USB──► Máquina 2 (cog-app) ──MySQL 3306──► Máquina 1 (cog-banco)
                       ├─ API dat-acqu-ino (INSERT)          └─ MySQL 8 + cog_solutions
                       └─ site web-data-viz (SELECT) ◄── navegador do produtor
```

| Máquina | VM no VirtualBox | Hostname | IP na rede `cog-rede` | Função |
|---|---|---|---|---|
| Máquina 1 – banco | `Lubuntu_modelo-v2` | `cog-banco` | `10.10.10.10` | MySQL 8.0 com o banco `cog_solutions` |
| Máquina 2 – aplicação | `Lubuntu_cog-app` | `cog-app` | `10.10.10.20` | Site (web-data-viz), API do Arduino e Arduino na USB |

Sistema das duas: **Ubuntu 22.04.5 LTS (Lubuntu)**. Usuário do Linux: `sptech`.

## 2. Rede (VirtualBox)

Cada VM tem duas placas de rede:

| Placa | Tipo | Para que serve |
|---|---|---|
| 1 (`enp0s3`) | NAT | Internet (apt, git, npm) e acesso do Windows por redirecionamento de porta |
| 2 (`enp0s8`) | Rede NAT `cog-rede` (10.10.10.0/24, sem DHCP) | Comunicação entre as duas máquinas, com IP fixo |

> A Rede NAT foi usada no lugar de Bridge/Host-Only porque funciona igual em
> casa e na faculdade e não depende do Wi-Fi da rede.

Criação da rede (no Windows):

```powershell
VBoxManage natnetwork add --netname cog-rede --network "10.10.10.0/24" --enable --dhcp off
VBoxManage modifyvm "Lubuntu_modelo-v2" --nic2 natnetwork --nat-network2 cog-rede
VBoxManage modifyvm "Lubuntu_cog-app"   --nic2 natnetwork --nat-network2 cog-rede
```

IP fixo (em cada máquina, trocando o hostname e o IP):

```bash
sudo hostnamectl set-hostname cog-banco        # na Máquina 2: cog-app
sudo nmcli con add type ethernet ifname enp0s8 con-name cog-rede \
     ipv4.method manual ipv4.addresses 10.10.10.10/24 \
     ipv4.never-default yes ipv6.method disabled   # na Máquina 2: 10.10.10.20/24
sudo nmcli con up cog-rede
ip -4 -br addr show enp0s8
```

Teste de comunicação:

```bash
ping -c 3 10.10.10.20     # na Máquina 1
ping -c 3 10.10.10.10     # na Máquina 2
```

### Portas acessíveis pelo Windows (redirecionamento da placa NAT)

| No Windows | Vai para | Uso |
|---|---|---|
| `127.0.0.1:2222` | Máquina 1, porta 22 | SSH do banco |
| `127.0.0.1:3307` | Máquina 1, porta 3306 | MySQL Workbench (usuário `cog_admin`) |
| `127.0.0.1:2223` | Máquina 2, porta 22 | SSH da aplicação |
| `127.0.0.1:3334` | Máquina 2, porta 3333 | Site / dashboard no navegador |

## 3. Máquina 1 – banco (`cog-banco`, 10.10.10.10)

### 3.1 MySQL aceitando conexões da rede

Arquivo `/etc/mysql/mysql.conf.d/mysqld.cnf` (o original foi salvo como `mysqld.cnf.original`):

```ini
bind-address            = 0.0.0.0
skip-name-resolve
mysqlx-bind-address     = 127.0.0.1
```

- `bind-address = 0.0.0.0`: o MySQL escuta em todas as placas, não só no `localhost`.
- `skip-name-resolve`: o MySQL não faz consulta de DNS reverso a cada conexão
  (os usuários são liberados por IP, então o DNS só atrasava o login).

```bash
sudo systemctl restart mysql
sudo ss -tlnp | grep 3306        # deve mostrar *:3306
```

### 3.2 Firewall (ufw)

A porta 3306 só fica aberta para a Máquina 2 e para o Workbench do Windows:

```bash
sudo ufw allow 22/tcp comment "SSH"
sudo ufw allow from 10.10.10.20 to any port 3306 proto tcp comment "MySQL - Maquina 2 (app)"
sudo ufw allow from 10.0.2.2   to any port 3306 proto tcp comment "MySQL - Workbench do Windows (NAT)"
sudo ufw enable
sudo ufw status numbered
```

### 3.3 Banco de dados (scripts, nesta ordem, como root)

```bash
mysql -u root -p < MonitoramentoCogumelo.sql   # recria o banco do zero + dados de teste
mysql -u root -p < views-dashboard.sql         # views da dashboard
mysql -u root -p < usuarios.sql                # usuários da aplicação (trocar as senhas antes)
```

Resultado esperado: 11 tabelas, 8 views e os dados de teste (3 empresas, 8 usuários,
4 câmaras, 6 sensores, 17 leituras, 9 parâmetros, 9 avisos). O fim do `MonitoramentoCogumelo.sql`
roda `SHOW TABLES` e `DESCRIBE` de cada tabela (prints de evidência).

### 3.4 Usuários do MySQL (menor privilégio)

| Usuário | Pode entrar de | Permissões | Quem usa |
|---|---|---|---|
| `site_app` | `10.10.10.20` | `SELECT, INSERT, UPDATE, DELETE` em `cog_solutions.*` | Site (web-data-viz) |
| `api_arduino` | `10.10.10.20` | só `INSERT` em `cog_solutions.Leitura` | API do Arduino (dat-acqu-ino) |
| `cog_admin` | `10.0.2.2` | `ALL` em `cog_solutions.*` | MySQL Workbench no Windows |

O `root` só entra de dentro da própria Máquina 1. O MySQL da VM usa
`validate_password` MEDIUM: as senhas precisam de maiúscula, minúscula, número e
caractere especial (senão dá erro 1819).

Testes de permissão feitos (resultado esperado entre parênteses):

| Teste | Resultado |
|---|---|
| `site_app` lê a tabela `Leitura` da Máquina 2 | OK |
| `site_app` tenta `DROP TABLE Leitura` | Negado (erro 1142) |
| `api_arduino` insere em `Leitura` | OK |
| `api_arduino` tenta ler a tabela `Login` | Negado (erro 1142) |
| `root` tenta entrar pelo Windows | Negado (erro 1045) |

## 4. Máquina 2 – aplicação (`cog-app`, 10.10.10.20)

### 4.1 Instalação

```bash
# Node.js 20 LTS (o Node do apt do Ubuntu 22.04 é antigo demais)
curl -fsSL https://deb.nodesource.com/setup_20.x -o /tmp/nodesource_setup.sh
sudo -E bash /tmp/nodesource_setup.sh
sudo apt-get install -y nodejs mysql-client

# o MySQL local desta VM fica desligado: o banco é o da Máquina 1
sudo systemctl disable --now mysql

git clone https://github.com/1S-Cog-Solutions/Monitoramento-de-Umidade-do-Substrato-e-do-Ar.git cog-solutions
```

### 4.2 Teste da conexão remota

```bash
mysql -h 10.10.10.10 -u site_app -p cog_solutions -e "SELECT CURRENT_USER(), @@hostname"
# esperado: site_app@10.10.10.20 | cog-banco
```

### 4.3 Site (web-data-viz)

`cogSolutions/.env.dev` desta máquina:

```
AMBIENTE_PROCESSO=desenvolvimento
DB_HOST=10.10.10.10
DB_DATABASE=cog_solutions
DB_USER=site_app
DB_PASSWORD=<senha do site_app>
DB_PORT=3306
APP_PORT=3333
APP_HOST=localhost
```

```bash
cd ~/cog-solutions && git update-index --skip-worktree cogSolutions/.env.dev   # não manda a senha para o git
cd cogSolutions && npm install && npm start
```

No Windows: `http://localhost:3334` (login de teste `ana@cogumaster.com.br` / `Teste@123`).

### 4.4 API do Arduino (dat-acqu-ino)

`cogSolutions/site/dat-acqu-ino/.env` (copiado do `.env.example`, fora do git):

```
DB_HOST=10.10.10.10
DB_PORT=3306
DB_DATABASE=cog_solutions
DB_USER=api_arduino
DB_PASSWORD=<senha do api_arduino>
```

```bash
sudo usermod -aG dialout $USER      # permissão na porta serial (sair e entrar de novo)
cd ~/cog-solutions/cogSolutions/site/dat-acqu-ino
npm install && npm start
```

### 4.5 Arduino na USB da VM

1. Gravar o sketch no Arduino pelo Windows e **fechar a IDE do Arduino**.
2. VirtualBox → `Lubuntu_cog-app` → **Configurações → USB**: filtro "Arduino Uno" (vendor `2341`).
3. Na VM: `ls /dev/ttyACM*` deve mostrar `/dev/ttyACM0`.

> O VirtualBox precisa estar instalado com o driver USB (instalador → *Repair*),
> senão a VM não consegue capturar o Arduino.

## 5. Teste ponta a ponta

1. Máquina 2: `npm start` em `site/dat-acqu-ino` → aparece `valores inseridos no banco: ...`
2. Máquina 1: `SELECT * FROM leitura ORDER BY id_leitura DESC LIMIT 5;`
3. Windows: `http://localhost:3334` → login → o dashboard mostra a leitura nova.
