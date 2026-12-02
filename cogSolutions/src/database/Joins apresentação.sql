-- =====================================================================
-- JOINS DA APRESENTAÇÃO - Cog Solutions
-- Rodar DEPOIS do MonitoramentoCogumelo.sql (usa os dados de teste dele).
-- =====================================================================

USE cog_solutions;

-- testes ---------

SELECT * FROM Empresa;
SELECT * FROM Usuario;
SELECT * FROM Login;
SELECT * FROM AmbienteCultivo;
SELECT * FROM Endereco;
SELECT * FROM Fase_cultivo;
SELECT * FROM camaras;
SELECT * FROM Parametro;
SELECT * FROM Sensor;
SELECT * FROM Leitura;
SELECT * FROM Aviso;


-- ===== A) LOGIN -> USUARIO -> EMPRESA =====

-- A1 JOIN: cada login com o usuário e a empresa dele
SELECT lg.idLogin,
       lg.email,
       u.nome         AS usuario,
       e.Empresa_nome AS empresa,
       u.admin
FROM Login lg
JOIN Usuario u ON u.idUsuario = lg.fk_Usuario
JOIN Empresa e ON e.idEmpresa = u.fk_Empresa
ORDER BY e.Empresa_nome, u.nome;

-- A2 Autenticação: e-mail + chave de acesso da empresa + senha (retorna 1 linha se tudo estiver certo)
SELECT u.idUsuario, u.nome, u.admin, e.Empresa_nome AS empresa
FROM Login lg
JOIN Usuario u ON u.idUsuario = lg.fk_Usuario
JOIN Empresa e ON e.idEmpresa = u.fk_Empresa
WHERE lg.email = 'ana@cogumaster.com.br'
  AND e.chaveAcesso = 'COG-7K2M9X'
  AND lg.senha = 'Teste@123';

-- A3 Autenticação com a chave de outra empresa (não retorna nenhuma linha)
SELECT u.idUsuario, u.nome, u.admin, e.Empresa_nome AS empresa
FROM Login lg
JOIN Usuario u ON u.idUsuario = lg.fk_Usuario
JOIN Empresa e ON e.idEmpresa = u.fk_Empresa
WHERE lg.email = 'ana@cogumaster.com.br'
  AND e.chaveAcesso = 'EST-4P8Q1Z'
  AND lg.senha = 'Teste@123';

-- A4 LEFT JOIN: usuários sem login (não conseguem entrar no sistema)
SELECT u.idUsuario, u.nome
FROM Usuario u
LEFT JOIN Login lg ON lg.fk_Usuario = u.idUsuario
WHERE lg.idLogin IS NULL;


-- ===== B) EMPRESA -> AMBIENTE DE CULTIVO -> ENDEREÇO =====

-- B1 JOIN: ambientes de cultivo de cada empresa com o endereço
SELECT e.Empresa_nome                           AS empresa,
       a.nome                                   AS ambiente,
       a.capacidade_sacos,
       CONCAT(en.logradouro, ', ', en.numero)   AS endereco,
       CONCAT(en.cidade, '/', en.UF)            AS cidade
FROM Empresa e
JOIN AmbienteCultivo a ON a.fk_Empresa         = e.idEmpresa
JOIN Endereco en       ON en.fk_ambienteCultivo = a.IdAmbienteCultivo
ORDER BY e.Empresa_nome, a.nome;

-- B2 LEFT JOIN: todas as empresas, mesmo sem ambiente ou sem endereço
SELECT e.Empresa_nome                  AS empresa,
       a.nome                          AS ambiente,
       CONCAT(en.cidade, '/', en.UF)   AS cidade
FROM Empresa e
LEFT JOIN AmbienteCultivo a ON a.fk_Empresa          = e.idEmpresa
LEFT JOIN Endereco en       ON en.fk_ambienteCultivo = a.IdAmbienteCultivo
ORDER BY e.Empresa_nome, a.nome;

-- B3 RIGHT JOIN: ambientes de cultivo sem endereço cadastrado
SELECT a.IdAmbienteCultivo, a.nome AS ambiente
FROM Endereco en
RIGHT JOIN AmbienteCultivo a ON en.fk_ambienteCultivo = a.IdAmbienteCultivo
WHERE en.idEndereco IS NULL;

-- B4 Capacidade total (sacos) de cada empresa
SELECT e.Empresa_nome                       AS empresa,
       COUNT(a.IdAmbienteCultivo)           AS qtdAmbientes,
       COALESCE(SUM(a.capacidade_sacos), 0) AS capacidadeTotal
FROM Empresa e
LEFT JOIN AmbienteCultivo a ON a.fk_Empresa = e.idEmpresa
GROUP BY e.idEmpresa, e.Empresa_nome
ORDER BY capacidadeTotal DESC;


-- ===== C) AMBIENTE -> CÂMARAS -> FASE DO CULTIVO =====

-- C1 JOIN: cada câmara com o ambiente, a empresa e a fase atual
SELECT e.Empresa_nome AS empresa,
       a.nome         AS ambiente,
       c.idCamara,
       f.nome         AS fase,
       c.dt_inicio,
       c.dt_final
FROM camaras c
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
JOIN Empresa e         ON e.idEmpresa         = a.fk_Empresa
JOIN Fase_cultivo f    ON f.id_Fase_cultivo   = c.Fk_fase_cultivo
ORDER BY e.Empresa_nome, a.nome, c.idCamara;

-- C2 RIGHT JOIN: todas as empresas, mesmo sem câmara
SELECT e.Empresa_nome AS empresa,
       a.nome         AS ambiente,
       c.idCamara,
       f.nome         AS fase
FROM camaras c
JOIN Fase_cultivo f           ON f.id_Fase_cultivo   = c.Fk_fase_cultivo
RIGHT JOIN AmbienteCultivo a  ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
RIGHT JOIN Empresa e          ON e.idEmpresa         = a.fk_Empresa
ORDER BY e.Empresa_nome, a.nome, c.idCamara;

-- C3 Quantas câmaras estão em cada fase
SELECT f.nome            AS fase,
       COUNT(c.idCamara) AS qtdCamaras
FROM Fase_cultivo f
LEFT JOIN camaras c ON c.Fk_fase_cultivo = f.id_Fase_cultivo
                   AND c.dt_final IS NULL
GROUP BY f.id_Fase_cultivo, f.nome
ORDER BY f.id_Fase_cultivo;


-- ===== D) LEITURA -> SENSOR -> CÂMARA =====

-- D1 JOIN: leituras com o sensor e a câmara (mais recentes primeiro)
SELECT l.id_leitura,
       l.dtHora,
       c.idCamara,
       a.nome AS ambiente,
       s.idSensor,
       s.tipo AS sensor,
       l.umidadeAr,
       l.umidadeSolo,
       l.Temperatura
FROM Leitura l
JOIN Sensor s          ON s.idSensor          = l.fkSensor
JOIN camaras c         ON c.idCamara          = s.fk_camaras
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
ORDER BY l.dtHora DESC, l.id_leitura;

-- D2 Só o DHT11: umidade do ar e temperatura
SELECT l.dtHora, c.idCamara, s.idSensor, l.umidadeAr, l.Temperatura
FROM Leitura l
JOIN Sensor s  ON s.idSensor = l.fkSensor
JOIN camaras c ON c.idCamara = s.fk_camaras
WHERE s.tipo = 'DHT11'
ORDER BY l.dtHora DESC;

-- D3 Só o capacitivo: umidade do solo (substrato)
SELECT l.dtHora, c.idCamara, s.idSensor, l.umidadeSolo
FROM Leitura l
JOIN Sensor s  ON s.idSensor = l.fkSensor
JOIN camaras c ON c.idCamara = s.fk_camaras
WHERE s.tipo = 'Capacitivo - Substrato'
ORDER BY l.dtHora DESC;

-- D4 Leitura + fase da câmara onde o sensor está
SELECT l.id_leitura,
       l.dtHora,
       c.idCamara,
       f.nome AS fase,
       s.tipo AS sensor,
       l.umidadeAr,
       l.umidadeSolo,
       l.Temperatura
FROM Leitura l
JOIN Sensor s       ON s.idSensor        = l.fkSensor
JOIN camaras c      ON c.idCamara        = s.fk_camaras
JOIN Fase_cultivo f ON f.id_Fase_cultivo = c.Fk_fase_cultivo
ORDER BY c.idCamara, l.dtHora;


-- ===== E) FASE DO CULTIVO -> PARÂMETRO (FAIXA IDEAL) =====

-- E1 Faixas ideais de cada fase, na ordem do cultivo
SELECT f.nome         AS fase,
       p.faixa_ideal  AS variavel,
       p.valor_min,
       p.valor_max,
       p.metrica
FROM Parametro p
JOIN Fase_cultivo f ON f.id_Fase_cultivo = p.Fk_Fase_cultivo
ORDER BY f.id_Fase_cultivo, p.id_Parametro;

-- E2 Faixa ideal de cada câmara (pela fase atual dela)
SELECT c.idCamara,
       f.nome                                                   AS fase,
       p.faixa_ideal                                            AS variavel,
       CONCAT(p.valor_min, ' a ', p.valor_max, ' ', p.metrica)  AS faixa
FROM camaras c
JOIN Fase_cultivo f ON f.id_Fase_cultivo = c.Fk_fase_cultivo
JOIN Parametro p    ON p.Fk_Fase_cultivo = f.id_Fase_cultivo
ORDER BY c.idCamara, p.id_Parametro;

-- E3 Faixa ideal + leitura (umidade do ar): cada leitura com os limites da fase da câmara
SELECT c.idCamara,
       f.nome        AS fase,
       l.dtHora,
       l.umidadeAr   AS valorLido,
       p.valor_min,
       p.valor_max
FROM Leitura l
JOIN Sensor s       ON s.idSensor        = l.fkSensor
JOIN camaras c      ON c.idCamara        = s.fk_camaras
JOIN Fase_cultivo f ON f.id_Fase_cultivo = c.Fk_fase_cultivo
JOIN Parametro p    ON p.Fk_Fase_cultivo = f.id_Fase_cultivo
                   AND p.faixa_ideal     = 'umidadeAr'
WHERE l.umidadeAr IS NOT NULL
ORDER BY c.idCamara, l.dtHora;


-- ===== F) ALERTAS CALCULADOS (LEITURA FORA DA FAIXA IDEAL) =====
-- Alerta = leitura abaixo do mínimo ou acima do máximo da faixa da fase da câmara

-- F1 Umidade do AR fora da faixa
SELECT e.Empresa_nome AS empresa, c.idCamara, f.nome AS fase,
       l.dtHora, l.umidadeAr AS valorLido, p.valor_min, p.valor_max
FROM Leitura l
JOIN Sensor s          ON s.idSensor          = l.fkSensor
JOIN camaras c         ON c.idCamara          = s.fk_camaras
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
JOIN Empresa e         ON e.idEmpresa         = a.fk_Empresa
JOIN Fase_cultivo f    ON f.id_Fase_cultivo   = c.Fk_fase_cultivo
JOIN Parametro p       ON p.Fk_Fase_cultivo   = f.id_Fase_cultivo
                      AND p.faixa_ideal       = 'umidadeAr'
WHERE l.umidadeAr < p.valor_min OR l.umidadeAr > p.valor_max
ORDER BY l.dtHora;

-- F2 TEMPERATURA fora da faixa
SELECT e.Empresa_nome AS empresa, c.idCamara, f.nome AS fase,
       l.dtHora, l.Temperatura AS valorLido, p.valor_min, p.valor_max
FROM Leitura l
JOIN Sensor s          ON s.idSensor          = l.fkSensor
JOIN camaras c         ON c.idCamara          = s.fk_camaras
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
JOIN Empresa e         ON e.idEmpresa         = a.fk_Empresa
JOIN Fase_cultivo f    ON f.id_Fase_cultivo   = c.Fk_fase_cultivo
JOIN Parametro p       ON p.Fk_Fase_cultivo   = f.id_Fase_cultivo
                      AND p.faixa_ideal       = 'temperatura'
WHERE l.Temperatura < p.valor_min OR l.Temperatura > p.valor_max
ORDER BY l.dtHora;

-- F3 Umidade do SOLO (substrato) fora da faixa
SELECT e.Empresa_nome AS empresa, c.idCamara, f.nome AS fase,
       l.dtHora, l.umidadeSolo AS valorLido, p.valor_min, p.valor_max
FROM Leitura l
JOIN Sensor s          ON s.idSensor          = l.fkSensor
JOIN camaras c         ON c.idCamara          = s.fk_camaras
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
JOIN Empresa e         ON e.idEmpresa         = a.fk_Empresa
JOIN Fase_cultivo f    ON f.id_Fase_cultivo   = c.Fk_fase_cultivo
JOIN Parametro p       ON p.Fk_Fase_cultivo   = f.id_Fase_cultivo
                      AND p.faixa_ideal       = 'umidadeSolo'
WHERE l.umidadeSolo < p.valor_min OR l.umidadeSolo > p.valor_max
ORDER BY l.dtHora;

-- F4 DASHBOARD: ar e temperatura na mesma linha, cada um com a sua faixa
SELECT c.idCamara,
       f.nome         AS fase,
       l.dtHora,
       l.umidadeAr,
       pa.valor_min   AS arMin,
       pa.valor_max   AS arMax,
       l.Temperatura,
       pt.valor_min   AS tempMin,
       pt.valor_max   AS tempMax
FROM Leitura l
JOIN Sensor s          ON s.idSensor        = l.fkSensor
JOIN camaras c         ON c.idCamara        = s.fk_camaras
JOIN Fase_cultivo f    ON f.id_Fase_cultivo = c.Fk_fase_cultivo
LEFT JOIN Parametro pa ON pa.Fk_Fase_cultivo = f.id_Fase_cultivo AND pa.faixa_ideal = 'umidadeAr'
LEFT JOIN Parametro pt ON pt.Fk_Fase_cultivo = f.id_Fase_cultivo AND pt.faixa_ideal = 'temperatura'
WHERE l.umidadeAr   < pa.valor_min OR l.umidadeAr   > pa.valor_max
   OR l.Temperatura < pt.valor_min OR l.Temperatura > pt.valor_max
ORDER BY l.dtHora, c.idCamara;


-- ===== G) AVISOS REGISTRADOS (TABELA AVISO) =====

-- G1 JOIN: cada aviso com a leitura, o sensor, a câmara e a faixa que foi violada
SELECT av.idAviso,
       av.nivel,
       av.dtHora,
       c.idCamara,
       s.idSensor,
       p.faixa_ideal                                   AS variavel,
       CASE p.faixa_ideal
           WHEN 'temperatura' THEN l.Temperatura
           WHEN 'umidadeAr'   THEN l.umidadeAr
           ELSE l.umidadeSolo
       END                                             AS valorLido,
       CONCAT(p.valor_min, ' a ', p.valor_max, ' ', p.metrica) AS faixaIdeal
FROM Aviso av
JOIN Leitura l   ON l.id_leitura  = av.fk_Leitura
                AND l.fkSensor    = av.fk_Sensor
JOIN Sensor s    ON s.idSensor    = l.fkSensor
JOIN camaras c   ON c.idCamara    = s.fk_camaras
JOIN Parametro p ON p.id_Parametro = av.fk_Parametro
ORDER BY av.dtHora DESC, av.idAviso;

-- G2 Quantidade de avisos por câmara e nível
SELECT c.idCamara,
       av.nivel,
       COUNT(*) AS qtdAvisos
FROM Aviso av
JOIN Sensor s  ON s.idSensor = av.fk_Sensor
JOIN camaras c ON c.idCamara = s.fk_camaras
GROUP BY c.idCamara, av.nivel
ORDER BY c.idCamara, av.nivel;

-- G3 LEFT JOIN: leituras de substrato fora da faixa que ainda não geraram aviso
SELECT l.id_leitura, l.fkSensor, l.dtHora, l.umidadeSolo, p.valor_min, p.valor_max
FROM Leitura l
JOIN Sensor s       ON s.idSensor        = l.fkSensor
JOIN camaras c      ON c.idCamara        = s.fk_camaras
JOIN Parametro p    ON p.Fk_Fase_cultivo = c.Fk_fase_cultivo
                   AND p.faixa_ideal     = 'umidadeSolo'
LEFT JOIN Aviso av  ON av.fk_Leitura     = l.id_leitura
                   AND av.fk_Sensor      = l.fkSensor
                   AND av.fk_Parametro   = p.id_Parametro
WHERE (l.umidadeSolo < p.valor_min OR l.umidadeSolo > p.valor_max)
  AND av.idAviso IS NULL;


-- ===== H) JOINS DE APOIO (falhas de monitoramento) =====

-- H1 RIGHT JOIN: sensores sem nenhuma leitura (possível falha de comunicação)
SELECT s.idSensor, s.tipo, s.statuss AS status, s.fk_camaras AS idCamara
FROM Leitura l
RIGHT JOIN Sensor s ON l.fkSensor = s.idSensor
WHERE l.id_leitura IS NULL;

-- H2 RIGHT JOIN: câmaras sem nenhum sensor instalado
SELECT a.nome AS ambiente, c.idCamara
FROM Sensor s
RIGHT JOIN camaras c   ON s.fk_camaras        = c.idCamara
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
WHERE s.idSensor IS NULL;


-- ===== I) HIERARQUIA DE USUÁRIOS =====

-- I1 JOIN: usuários que têm empresa
SELECT u.idUsuario, u.nome AS usuario, e.Empresa_nome AS empresa
FROM Usuario u
JOIN Empresa e ON e.idEmpresa = u.fk_Empresa
ORDER BY e.Empresa_nome, u.nome;

-- I2 auto JOIN: usuário e seu supervisor
--    LEFT JOIN para quem não tem supervisor não sumir do resultado
SELECT u.idUsuario,
       u.nome AS usuario,
       s.nome AS supervisor
FROM Usuario u
LEFT JOIN Usuario s ON s.idUsuario = u.fk_supervisor
ORDER BY u.idUsuario;

-- I3 Visão completa: usuário + empresa + supervisor
SELECT u.idUsuario,
       u.nome         AS usuario,
       e.Empresa_nome AS empresa,
       s.nome         AS supervisor
FROM Usuario u
LEFT JOIN Empresa e ON e.idEmpresa = u.fk_Empresa
LEFT JOIN Usuario s ON s.idUsuario = u.fk_supervisor
ORDER BY e.Empresa_nome, u.nome;

-- I4 Cadeia hierárquica (usuário -> supervisor -> supervisor do supervisor)
SELECT u.nome  AS usuario,
       s.nome  AS supervisor,
       s2.nome AS supervisorDoSupervisor
FROM Usuario u
LEFT JOIN Usuario s  ON s.idUsuario  = u.fk_supervisor
LEFT JOIN Usuario s2 ON s2.idUsuario = s.fk_supervisor
WHERE u.fk_supervisor IS NOT NULL;

-- I5 Cada supervisor com os seus subordinados diretos
SELECT s.nome AS supervisor,
       u.nome AS subordinado
FROM Usuario s
JOIN Usuario u ON u.fk_supervisor = s.idUsuario
ORDER BY s.nome, u.nome;

-- I6 Usuários sem empresa
SELECT u.idUsuario, u.nome
FROM Usuario u
LEFT JOIN Empresa e ON e.idEmpresa = u.fk_Empresa
WHERE e.idEmpresa IS NULL;
