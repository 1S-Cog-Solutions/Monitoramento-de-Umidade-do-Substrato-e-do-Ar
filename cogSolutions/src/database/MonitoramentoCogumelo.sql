-- Integrantes:
-- Mariana O. Soares
-- Enzo Fuchs Bento
-- Christian Miranda
-- Vitor Alexandre
-- Victor Dos Passos
-- Paulo Henrique

-- =====================================================================
-- SCRIPT FINAL DO BANCO - Cog Solutions (conforme a Modelagem Lógica Final)
-- Recria tudo do zero: banco, tabelas, constraints e dados de teste.
-- Depois deste script, rodar: views-dashboard.sql e usuarios.sql (como root).
--
-- Modelo de negócio:
--   Empresa 1:N AmbienteCultivo (galpão/estufa, com endereço)
--   AmbienteCultivo 1:N camaras (cada câmara está em uma fase do cultivo)
--   camaras 1:N Sensor 1:N Leitura
--   Fase_cultivo 1:N Parametro (faixa ideal da fase, igual para todas as empresas)
--   Aviso = leitura fora da faixa (Leitura + Sensor + Parametro)
-- =====================================================================

DROP DATABASE IF EXISTS cog_solutions;
CREATE DATABASE cog_solutions;

USE cog_solutions;


-- Tabela 1: Empresa (cliente da Cog Solutions)
-- chaveAcesso: chave que o funcionário digita no cadastro para entrar na empresa
CREATE TABLE Empresa (
    idEmpresa INT AUTO_INCREMENT PRIMARY KEY,
    Empresa_nome VARCHAR(100) NOT NULL,
    cnpj CHAR(14) UNIQUE,
    chaveAcesso VARCHAR(100) NOT NULL UNIQUE,
    dtCadastro DATETIME DEFAULT CURRENT_TIMESTAMP
);


-- Tabela 2: Usuario (fk_supervisor = auto-relacionamento: quem é o responsável)
CREATE TABLE Usuario (
    idUsuario INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    fk_Empresa INT,
    fk_supervisor INT,
    admin TINYINT(1),
    CONSTRAINT chkAdmin CHECK (admin IN (0, 1)),
    CONSTRAINT fkUsuarioEmpresa
        FOREIGN KEY (fk_Empresa) REFERENCES Empresa(idEmpresa),
    CONSTRAINT fkUsuarioSupervisor
        FOREIGN KEY (fk_supervisor) REFERENCES Usuario(idUsuario)
);


-- Tabela 3: Login (1:1 com Usuario: e-mail e senha)
CREATE TABLE Login (
    idLogin INT AUTO_INCREMENT,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(50) NOT NULL,
    fk_Usuario INT NOT NULL UNIQUE,  -- UNIQUE garante o 1:1
    CONSTRAINT chkEmailLogin CHECK (email LIKE '%_@_%._%'),
    CONSTRAINT pkLogin PRIMARY KEY (idLogin, fk_Usuario),
    CONSTRAINT fkLoginUsuario
        FOREIGN KEY (fk_Usuario) REFERENCES Usuario(idUsuario)
);


-- Tabela 4: AmbienteCultivo (galpão/estufa da empresa, onde ficam as câmaras)
CREATE TABLE AmbienteCultivo (
    IdAmbienteCultivo INT AUTO_INCREMENT,
    fk_Empresa INT NOT NULL,
    nome VARCHAR(50) NOT NULL,
    capacidade_sacos INT DEFAULT 800,
    CONSTRAINT chkCapacidade CHECK (capacidade_sacos > 0),
    CONSTRAINT pkAmbiente PRIMARY KEY (IdAmbienteCultivo, fk_Empresa),
    CONSTRAINT uqAmbienteId UNIQUE (IdAmbienteCultivo),
    CONSTRAINT fkAmbienteEmpresa
        FOREIGN KEY (fk_Empresa) REFERENCES Empresa(idEmpresa)
);


-- Tabela 5: Endereco (1:1 com AmbienteCultivo: o endereço do galpão/estufa)
CREATE TABLE Endereco (
    idEndereco INT AUTO_INCREMENT,
    cep CHAR(10) NOT NULL,
    logradouro VARCHAR(45) NOT NULL,
    numero CHAR(10) NOT NULL,
    complemento VARCHAR(45),
    bairro VARCHAR(45) NOT NULL,
    cidade VARCHAR(45) NOT NULL,
    UF VARCHAR(45) NOT NULL,
    fk_ambienteCultivo INT NOT NULL UNIQUE,  -- UNIQUE garante o 1:1
    CONSTRAINT pkEndereco PRIMARY KEY (idEndereco, fk_ambienteCultivo),
    CONSTRAINT fkEnderecoAmbiente
        FOREIGN KEY (fk_ambienteCultivo) REFERENCES AmbienteCultivo(IdAmbienteCultivo)
);


-- Tabela 6: Fase_cultivo (fases do champignon dentro do limite do DHT11)
-- Compostagem e pasteurização ficam fora: passam de 50 °C, além do que o DHT11 mede
CREATE TABLE Fase_cultivo (
    id_Fase_cultivo INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(45) NOT NULL UNIQUE
);


-- Tabela 7: camaras (câmaras de cultivo dentro do ambiente, cada uma em uma fase)
-- dt_final NULL = câmara em produção
CREATE TABLE camaras (
    idCamara INT AUTO_INCREMENT,
    fkAmbienteCultivo INT NOT NULL,
    dt_inicio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dt_final DATETIME NULL,
    Fk_fase_cultivo INT NOT NULL,
    CONSTRAINT chkCamaraDatas CHECK (dt_final IS NULL OR dt_final >= dt_inicio),
    CONSTRAINT pkCamara PRIMARY KEY (idCamara, fkAmbienteCultivo, Fk_fase_cultivo),
    CONSTRAINT uqCamaraId UNIQUE (idCamara),
    CONSTRAINT fkCamaraAmbiente
        FOREIGN KEY (fkAmbienteCultivo) REFERENCES AmbienteCultivo(IdAmbienteCultivo),
    CONSTRAINT fkCamaraFase
        FOREIGN KEY (Fk_fase_cultivo) REFERENCES Fase_cultivo(id_Fase_cultivo)
);


-- Tabela 8: Parametro (faixa ideal de cada variável em cada fase)
-- faixa_ideal = variável medida (mesmo nome da coluna da tabela Leitura)
-- metrica     = unidade de medida
CREATE TABLE Parametro (
    id_Parametro INT AUTO_INCREMENT,
    faixa_ideal VARCHAR(45) NOT NULL,
    valor_min DECIMAL(4,1) NOT NULL,
    valor_max DECIMAL(4,1) NOT NULL,
    metrica VARCHAR(45) NOT NULL,
    Fk_Fase_cultivo INT NOT NULL,
    CONSTRAINT chkFaixaIdeal CHECK (faixa_ideal IN ('temperatura', 'umidadeAr', 'umidadeSolo')),
    CONSTRAINT chkMetrica CHECK (metrica IN ('°C', '%')),
    CONSTRAINT chkValores CHECK (valor_min <= valor_max),
    CONSTRAINT pkParametro PRIMARY KEY (id_Parametro, Fk_Fase_cultivo),
    CONSTRAINT uqParametroId UNIQUE (id_Parametro),
    CONSTRAINT uqParametroFase UNIQUE (Fk_Fase_cultivo, faixa_ideal),
    CONSTRAINT fkParametroFase
        FOREIGN KEY (Fk_Fase_cultivo) REFERENCES Fase_cultivo(id_Fase_cultivo)
);


-- Tabela 9: Sensor
-- DHT11 mede umidade do ar e temperatura; o capacitivo mede a umidade do substrato
CREATE TABLE Sensor (
    idSensor INT AUTO_INCREMENT PRIMARY KEY,
    tipo VARCHAR(40) NOT NULL,
    statuss VARCHAR(20) DEFAULT 'Ativo',
    fk_camaras INT NOT NULL,
    CONSTRAINT chkTipo CHECK (tipo IN ('DHT11/Capacitivo - Substrato', 'DHT11', 'Capacitivo - Substrato')),
    CONSTRAINT chkStatuss CHECK (statuss IN ('Ativo', 'Inativo')),
    CONSTRAINT fkSensorCamara
        FOREIGN KEY (fk_camaras) REFERENCES camaras(idCamara)
);


-- Tabela 10: Leitura (histórico do sensoriamento)
-- O DHT11 preenche umidadeAr e Temperatura; o capacitivo preenche umidadeSolo
CREATE TABLE Leitura (
    id_leitura INT AUTO_INCREMENT,
    fkSensor INT NOT NULL,
    umidadeAr DECIMAL(4,1) NULL,
    umidadeSolo DECIMAL(4,1) NULL,
    Temperatura DECIMAL(4,1) NULL,
    dtHora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chkUmidadeAr CHECK (umidadeAr BETWEEN 0 AND 100),
    CONSTRAINT chkUmidadeSolo CHECK (umidadeSolo BETWEEN 0 AND 100),
    CONSTRAINT pkLeitura PRIMARY KEY (id_leitura, fkSensor),
    CONSTRAINT fkLeituraSensor FOREIGN KEY (fkSensor) REFERENCES Sensor(idSensor),
    -- as telas sempre buscam "as leituras mais recentes do sensor X"
    INDEX idxLeituraSensorData (fkSensor, dtHora)
);


-- Tabela 11: Aviso (registro de uma leitura fora da faixa ideal)
CREATE TABLE Aviso (
    idAviso INT AUTO_INCREMENT PRIMARY KEY,
    fk_Parametro INT NOT NULL,
    fk_Leitura INT NOT NULL,
    fk_Sensor INT NOT NULL,
    nivel VARCHAR(45) NOT NULL,
    dtHora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chkNivel CHECK (nivel IN ('Atenção', 'Crítico')),
    CONSTRAINT fkAvisoParametro
        FOREIGN KEY (fk_Parametro) REFERENCES Parametro(id_Parametro),
    CONSTRAINT fkAvisoLeitura
        FOREIGN KEY (fk_Leitura, fk_Sensor) REFERENCES Leitura(id_leitura, fkSensor)
);


-- =====================================================================
-- DADOS DE TESTE
-- =====================================================================

INSERT INTO Empresa (Empresa_nome, cnpj, chaveAcesso) VALUES
('Cogumelos Cogumaster SP',    '12345678000195', 'COG-7K2M9X'),  -- id 1
('Estufas e Cogumelos Brasil', '38710932000175', 'EST-4P8Q1Z'),  -- id 2
('Fungicultura Paris Brasil',  '98765432000110', 'FUN-2R6T5W');  -- id 3 (ainda sem ambiente, para o LEFT JOIN)


INSERT INTO Usuario (nome, fk_Empresa, fk_supervisor, admin) VALUES
('Ana Lima',       1, NULL, 1),   -- id 1 (gestora)
('Diego Rocha',    1, 1,    1),   -- id 2 (gestor), supervisor: Ana
('Fábio Teixeira', 1, 1,    1),   -- id 3 (gestor), supervisor: Ana
('Helena Duarte',  NULL, NULL, NULL); -- id 4 (sem empresa e sem login)

INSERT INTO Usuario (nome, fk_Empresa, fk_supervisor, admin) VALUES
('Bruno Costa',    1, 1, 0),      -- id 5, supervisor: Ana
('Elisa Prado',    1, 2, 0),      -- id 6, supervisor: Diego
('Gustavo Alves',  1, 3, 0),      -- id 7, supervisor: Fábio
('Carla Mendes',   1, 2, 0);      -- id 8, supervisor: Diego


-- A Helena (id 4) fica sem login de propósito
INSERT INTO Login (email, senha, fk_Usuario) VALUES
('ana@cogumaster.com.br',         'Teste@123', 1),
('diego@estufascogumelos.com.br', 'Teste@123', 2),
('fabio@parisbrasil.com.br',      'Teste@123', 3),
('bruno@cogumaster.com.br',       'Teste@123', 5),
('elisa@estufascogumelos.com.br', 'Teste@123', 6),
('gustavo@parisbrasil.com.br',    'Teste@123', 7),
('carla@cogumaster.com.br',       'Teste@123', 8);


INSERT INTO AmbienteCultivo (nome, capacidade_sacos, fk_Empresa) VALUES
('Galpão Mogi',        3000, 1),  -- id 1, Cogumaster
('Unidade Piracicaba', 1500, 1),  -- id 2, Cogumaster (sem endereço, para o LEFT JOIN)
('Estufa Suzano',       950, 2);  -- id 3, Estufas e Cogumelos Brasil


INSERT INTO Endereco (cep, logradouro, numero, complemento, bairro, cidade, UF, fk_ambienteCultivo) VALUES
('08730-000', 'Estrada dos Cogumelos', '1200', 'Sítio 3',  'Taboão',          'Mogi das Cruzes', 'SP', 1),
('08600-000', 'Avenida Fungicultura',  '450',  'Galpão B', 'Jardim Paulista', 'Suzano',          'SP', 3);


INSERT INTO Fase_cultivo (nome) VALUES
('Incubação'),     -- id 1
('Indução'),       -- id 2
('Frutificação');  -- id 3


INSERT INTO camaras (fkAmbienteCultivo, Fk_fase_cultivo, dt_inicio, dt_final) VALUES
(1, 1, '2026-11-20 08:00:00', NULL),  -- id 1, Galpão Mogi - Incubação (sensor do Arduino)
(1, 3, '2026-11-10 08:00:00', NULL),  -- id 2, Galpão Mogi - Frutificação
(3, 3, '2026-11-05 08:00:00', NULL),  -- id 3, Estufa Suzano - Frutificação
(2, 2, '2026-11-25 08:00:00', NULL);  -- id 4, Unidade Piracicaba - Indução (ainda sem sensor)


-- Faixas ideais do champignon de Paris
INSERT INTO Parametro (Fk_Fase_cultivo, faixa_ideal, valor_min, valor_max, metrica) VALUES
(1, 'temperatura', 20.0, 22.0, '°C'),  -- id 1
(1, 'umidadeAr',   90.0, 95.0, '%'),   -- id 2
(1, 'umidadeSolo', 65.0, 70.0, '%'),   -- id 3
(2, 'temperatura', 23.0, 25.0, '°C'),  -- id 4
(2, 'umidadeAr',   90.0, 95.0, '%'),   -- id 5
(2, 'umidadeSolo', 70.0, 75.0, '%'),   -- id 6
(3, 'temperatura', 16.0, 22.0, '°C'),  -- id 7
(3, 'umidadeAr',   80.0, 90.0, '%'),   -- id 8
(3, 'umidadeSolo', 60.0, 65.0, '%');   -- id 9


-- A posição de cada sensor fica no comentário
INSERT INTO Sensor (tipo, statuss, fk_camaras) VALUES
('DHT11/Capacitivo - Substrato', 'Ativo',   1),  -- id 1, Câmara 1 - Arduino do protótipo
('Capacitivo - Substrato',       'Ativo',   1),  -- id 2, Câmara 1 - Prateleira A, saco 12
('DHT11',                        'Ativo',   2),  -- id 3, Câmara 2 - Setor central
('Capacitivo - Substrato',       'Ativo',   2),  -- id 4, Câmara 2 - Prateleira B, saco 45
('DHT11',                        'Inativo', 3),  -- id 5, Câmara 3 - em manutenção (sem leituras)
('Capacitivo - Substrato',       'Ativo',   3);  -- id 6, Câmara 3 - Prateleira C, saco 08


-- Leituras com a data e hora atuais (Câmara 1 - Incubação)
INSERT INTO Leitura (umidadeAr, umidadeSolo, Temperatura, fkSensor) VALUES
(93.0, 69.0, 23.4, 1),   -- id 1: temperatura acima do máximo
(92.5, 66.0, 21.5, 1),   -- id 2: tudo dentro da faixa
(NULL, 72.0, NULL, 2);   -- id 3: substrato acima do máximo

-- Leituras com data e hora definidas
INSERT INTO Leitura (umidadeAr, umidadeSolo, Temperatura, fkSensor, dtHora) VALUES
-- Câmara 1 (Incubação: 20-22 °C, ar 90-95%, substrato 65-70%)
(93.5, 68.0, 21.0, 1, '2026-11-30 08:00:00'),  -- id 4
(92.0, 67.5, 21.2, 1, '2026-11-30 08:05:00'),  -- id 5
(84.0, 62.0, 24.5, 1, '2026-11-30 08:10:00'),  -- id 6: ar abaixo, temperatura acima, substrato abaixo
(NULL, 68.0, NULL, 2, '2026-11-30 08:00:00'),  -- id 7
(NULL, 71.0, NULL, 2, '2026-11-30 08:05:00'),  -- id 8: substrato acima
-- Câmara 2 (Frutificação: 16-22 °C, ar 80-90%, substrato 60-65%)
(85.0, NULL, 18.5, 3, '2026-11-30 08:00:00'),  -- id 9
(88.0, NULL, 19.0, 3, '2026-11-30 08:05:00'),  -- id 10
(78.0, NULL, 23.5, 3, '2026-11-30 08:10:00'),  -- id 11: ar abaixo e temperatura acima
(NULL, 62.0, NULL, 4, '2026-11-30 08:00:00'),  -- id 12
(NULL, 63.5, NULL, 4, '2026-11-30 08:05:00'),  -- id 13
(NULL, 58.0, NULL, 4, '2026-11-30 08:10:00'),  -- id 14: substrato abaixo
-- Câmara 3 (Frutificação) - o sensor 5 está inativo e não tem leituras
(NULL, 61.0, NULL, 6, '2026-11-30 08:00:00'),  -- id 15
(NULL, 64.0, NULL, 6, '2026-11-30 08:05:00'),  -- id 16
(NULL, 66.5, NULL, 6, '2026-11-30 08:10:00');  -- id 17: substrato acima


-- Avisos das leituras fora da faixa (Crítico = desvio maior que metade da largura da faixa)
-- A leitura 8 fica sem aviso de propósito, para o LEFT JOIN "fora da faixa sem aviso"
INSERT INTO Aviso (fk_Parametro, fk_Leitura, fk_Sensor, nivel, dtHora) VALUES
(1, 1,  1, 'Crítico', NOW()),                   -- temperatura 23.4 (máx 22)
(3, 3,  2, 'Atenção', NOW()),                   -- substrato 72.0 (máx 70)
(2, 6,  1, 'Crítico', '2026-11-30 08:10:00'),   -- ar 84.0 (mín 90)
(1, 6,  1, 'Crítico', '2026-11-30 08:10:00'),   -- temperatura 24.5 (máx 22)
(3, 6,  1, 'Crítico', '2026-11-30 08:10:00'),   -- substrato 62.0 (mín 65)
(8, 11, 3, 'Atenção', '2026-11-30 08:10:00'),   -- ar 78.0 (mín 80)
(7, 11, 3, 'Atenção', '2026-11-30 08:10:00'),   -- temperatura 23.5 (máx 22)
(9, 14, 4, 'Atenção', '2026-11-30 08:10:00'),   -- substrato 58.0 (mín 60)
(9, 17, 6, 'Atenção', '2026-11-30 08:10:00');   -- substrato 66.5 (máx 65)


-- As views da dashboard ficam no arquivo views-dashboard.sql (rodar depois deste script)
-- Os JOINs da apresentação ficam no arquivo "Joins apresentação.sql"


-- ===== VERIFICAÇÃO =====
SHOW TABLES;

DESCRIBE Empresa;
DESCRIBE Usuario;
DESCRIBE Login;
DESCRIBE AmbienteCultivo;
DESCRIBE Endereco;
DESCRIBE Fase_cultivo;
DESCRIBE camaras;
DESCRIBE Parametro;
DESCRIBE Sensor;
DESCRIBE Leitura;
DESCRIBE Aviso;
