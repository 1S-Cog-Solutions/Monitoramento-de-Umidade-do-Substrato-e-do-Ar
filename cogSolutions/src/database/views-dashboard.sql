-- =====================================================================
-- VIEWS DA DASHBOARD - Cog Solutions
-- Rodar DEPOIS do MonitoramentoCogumelo.sql (as tabelas precisam existir).
--
-- Todas as views têm idEmpresa e idAmbiente, para a API filtrar os dados
-- de cada cliente com: WHERE idEmpresa = ? AND idAmbiente = ?
--
-- Na dashboard, cada "câmara" é uma linha da tabela camaras:
--   idAmbiente = camaras.idCamara  (o nome da coluna ficou igual para o
--                                   front e as rotas continuarem iguais)
--   camara     = 'Câmara 01', 'Câmara 02'...
--   ambiente   = nome do galpão/estufa (AmbienteCultivo) onde a câmara fica
-- A fase e a faixa ideal são as da fase atual da câmara (Fase_cultivo + Parametro).
-- =====================================================================

USE cog_solutions;


-- ---------------------------------------------------------------------
-- 0) CÂMARA COMPLETA (base das outras views)
-- Uma linha por câmara: empresa, ambiente, fase atual e a faixa ideal de
-- cada variável. LEFT JOIN para a câmara aparecer mesmo sem faixa cadastrada.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_camara_faixas AS
SELECT a.fk_Empresa                                AS idEmpresa,
       c.idCamara                                  AS idAmbiente,
       CONCAT('Câmara ', LPAD(c.idCamara, 2, '0')) COLLATE utf8mb4_0900_ai_ci AS camara,
       a.nome                                      AS ambiente,
       f.nome                                      AS fase,
       c.dt_inicio,
       c.dt_final,
       pt.valor_min                                AS temperaturaMin,
       pt.valor_max                                AS temperaturaMax,
       pa.valor_min                                AS umidadeArMin,
       pa.valor_max                                AS umidadeArMax,
       ps.valor_min                                AS umidadeSoloMin,
       ps.valor_max                                AS umidadeSoloMax
FROM camaras c
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
JOIN Fase_cultivo f    ON f.id_Fase_cultivo   = c.Fk_fase_cultivo
LEFT JOIN Parametro pt ON pt.Fk_Fase_cultivo  = f.id_Fase_cultivo AND pt.faixa_ideal = 'temperatura'
LEFT JOIN Parametro pa ON pa.Fk_Fase_cultivo  = f.id_Fase_cultivo AND pa.faixa_ideal = 'umidadeAr'
LEFT JOIN Parametro ps ON ps.Fk_Fase_cultivo  = f.id_Fase_cultivo AND ps.faixa_ideal = 'umidadeSolo';


-- ---------------------------------------------------------------------
-- 1) ÚLTIMA LEITURA DE CADA SENSOR (cards de leitura atual / KPIs)
-- Uma linha por sensor: a leitura mais recente dele.
-- O sensor capacitivo só preenche umidadeSolo (o resto vem NULL).
-- Primeiro acha a data mais recente de cada sensor (GROUP BY, uma passada
-- só na tabela) e, se duas leituras tiverem a mesma data, fica com a de
-- maior id. Assim a view continua rápida com milhares de leituras.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_ultima_leitura AS
SELECT cf.idEmpresa,
       cf.idAmbiente,
       cf.camara,
       cf.ambiente,
       s.idSensor,
       s.tipo               AS tipoSensor,
       s.statuss            AS statusSensor,
       l.id_leitura         AS idLeitura,
       l.Temperatura        AS temperatura,
       l.umidadeAr,
       l.umidadeSolo,
       l.dtHora,
       DATE_FORMAT(l.dtHora, '%d/%m %H:%i') AS dataHora
FROM Leitura l
JOIN (
    -- id da leitura mais recente de cada sensor
    SELECT l2.fkSensor, MAX(l2.id_leitura) AS idLeitura
    FROM Leitura l2
    JOIN (
        -- data da leitura mais recente de cada sensor
        SELECT fkSensor, MAX(dtHora) AS maiorData
        FROM Leitura
        GROUP BY fkSensor
    ) recente ON recente.fkSensor = l2.fkSensor
             AND recente.maiorData = l2.dtHora
    GROUP BY l2.fkSensor
) ultima                ON ultima.fkSensor  = l.fkSensor
                       AND ultima.idLeitura = l.id_leitura
JOIN Sensor s           ON s.idSensor       = l.fkSensor
JOIN vw_camara_faixas cf ON cf.idAmbiente   = s.fk_camaras;


-- ---------------------------------------------------------------------
-- 2) HISTÓRICO DE LEITURAS (gráficos de linha do Chart.js)
-- Todas as leituras com a câmara, a hora já formatada e a fase/faixa ideal
-- atual da câmara (tela de Histórico).
-- A rota pega as mais recentes com ORDER BY dtHora DESC LIMIT n.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_historico_leituras AS
SELECT cf.idEmpresa,
       cf.idAmbiente,
       cf.camara,
       s.idSensor,
       l.id_leitura         AS idLeitura,
       l.Temperatura        AS temperatura,
       l.umidadeAr,
       l.umidadeSolo,
       l.dtHora,
       DATE_FORMAT(l.dtHora, '%H:%i:%s') AS hora,
       DATE_FORMAT(l.dtHora, '%d/%m/%Y') AS data,
       cf.fase,
       cf.temperaturaMin,
       cf.temperaturaMax,
       cf.umidadeArMin,
       cf.umidadeArMax,
       cf.umidadeSoloMin,
       cf.umidadeSoloMax
FROM Leitura l
JOIN Sensor s            ON s.idSensor     = l.fkSensor
JOIN vw_camara_faixas cf ON cf.idAmbiente  = s.fk_camaras;


-- ---------------------------------------------------------------------
-- 3) MÉDIA, MÍNIMO E MÁXIMO POR DIA (histórico / relatórios)
-- Uma linha por câmara e por dia. AVG, MIN e MAX ignoram os NULL.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_resumo_diario AS
SELECT a.fk_Empresa                                AS idEmpresa,
       c.idCamara                                  AS idAmbiente,
       CONCAT('Câmara ', LPAD(c.idCamara, 2, '0')) COLLATE utf8mb4_0900_ai_ci AS camara,
       DATE(l.dtHora)                              AS dia,
       DATE_FORMAT(MIN(l.dtHora), '%d/%m')         AS diaFormatado,
       ROUND(AVG(l.Temperatura), 1)                AS temperaturaMedia,
       MIN(l.Temperatura)                          AS temperaturaMin,
       MAX(l.Temperatura)                          AS temperaturaMax,
       ROUND(AVG(l.umidadeAr), 1)                  AS umidadeArMedia,
       MIN(l.umidadeAr)                            AS umidadeArMin,
       MAX(l.umidadeAr)                            AS umidadeArMax,
       ROUND(AVG(l.umidadeSolo), 1)                AS umidadeSoloMedia,
       MIN(l.umidadeSolo)                          AS umidadeSoloMin,
       MAX(l.umidadeSolo)                          AS umidadeSoloMax,
       COUNT(*)                                    AS qtdLeituras
FROM Leitura l
JOIN Sensor s          ON s.idSensor          = l.fkSensor
JOIN camaras c         ON c.idCamara          = s.fk_camaras
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
GROUP BY a.fk_Empresa, c.idCamara, DATE(l.dtHora);


-- ---------------------------------------------------------------------
-- 4) LEITURAS FORA DA FAIXA IDEAL (alertas)
-- A faixa vem da tabela Parametro, pela fase atual da câmara.
-- Filtra pela coluna preenchida, e não pelo tipo do sensor, porque o
-- sensor do Arduino é do tipo 'DHT11/Capacitivo - Substrato'.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_leituras_fora_faixa AS
SELECT cf.idEmpresa, cf.idAmbiente, cf.camara,
       cf.fase, 'temperatura' AS variavel,
       l.Temperatura AS valorLido, cf.temperaturaMin AS valorMin, cf.temperaturaMax AS valorMax,
       IF(l.Temperatura < cf.temperaturaMin, 'abaixo', 'acima') AS situacao,
       l.id_leitura AS idLeitura, l.dtHora, DATE_FORMAT(l.dtHora, '%d/%m %H:%i') AS dataHora
FROM Leitura l
JOIN Sensor s            ON s.idSensor    = l.fkSensor
JOIN vw_camara_faixas cf ON cf.idAmbiente = s.fk_camaras
WHERE l.Temperatura IS NOT NULL
  AND (l.Temperatura < cf.temperaturaMin OR l.Temperatura > cf.temperaturaMax)

UNION ALL

SELECT cf.idEmpresa, cf.idAmbiente, cf.camara,
       cf.fase, 'umidadeAr',
       l.umidadeAr, cf.umidadeArMin, cf.umidadeArMax,
       IF(l.umidadeAr < cf.umidadeArMin, 'abaixo', 'acima'),
       l.id_leitura, l.dtHora, DATE_FORMAT(l.dtHora, '%d/%m %H:%i')
FROM Leitura l
JOIN Sensor s            ON s.idSensor    = l.fkSensor
JOIN vw_camara_faixas cf ON cf.idAmbiente = s.fk_camaras
WHERE l.umidadeAr IS NOT NULL
  AND (l.umidadeAr < cf.umidadeArMin OR l.umidadeAr > cf.umidadeArMax)

UNION ALL

SELECT cf.idEmpresa, cf.idAmbiente, cf.camara,
       cf.fase, 'umidadeSolo',
       l.umidadeSolo, cf.umidadeSoloMin, cf.umidadeSoloMax,
       IF(l.umidadeSolo < cf.umidadeSoloMin, 'abaixo', 'acima'),
       l.id_leitura, l.dtHora, DATE_FORMAT(l.dtHora, '%d/%m %H:%i')
FROM Leitura l
JOIN Sensor s            ON s.idSensor    = l.fkSensor
JOIN vw_camara_faixas cf ON cf.idAmbiente = s.fk_camaras
WHERE l.umidadeSolo IS NOT NULL
  AND (l.umidadeSolo < cf.umidadeSoloMin OR l.umidadeSolo > cf.umidadeSoloMax);


-- ---------------------------------------------------------------------
-- 5) CÂMARAS DA EMPRESA (tabela de câmaras, faixas ideais e KPI de sensores)
-- Uma linha por câmara: fase atual, faixa ideal de cada variável,
-- sensores ativos e a data da última leitura.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_camaras_dashboard AS
SELECT cf.idEmpresa,
       cf.idAmbiente,
       cf.camara,
       cf.ambiente,
       cf.fase,
       cf.temperaturaMin,
       cf.temperaturaMax,
       cf.umidadeArMin,
       cf.umidadeArMax,
       cf.umidadeSoloMin,
       cf.umidadeSoloMax,
       (SELECT COUNT(*) FROM Sensor s
         WHERE s.fk_camaras = cf.idAmbiente AND s.statuss = 'Ativo') AS sensoresAtivos,
       (SELECT COUNT(*) FROM Sensor s
         WHERE s.fk_camaras = cf.idAmbiente)                         AS sensoresTotal,
       (SELECT MAX(l.dtHora) FROM Leitura l
          JOIN Sensor s ON s.idSensor = l.fkSensor
         WHERE s.fk_camaras = cf.idAmbiente)                         AS ultimaLeitura
FROM vw_camara_faixas cf
WHERE cf.dt_final IS NULL;   -- só câmaras em produção


-- ---------------------------------------------------------------------
-- 6) RESUMO DOS ALERTAS DAS ÚLTIMAS 24 H (tela de Alertas)
-- Junta as leituras fora da faixa por câmara e variável, para a tela não
-- mostrar um alerta por leitura (o Arduino manda uma a cada 2 s).
-- menorValor = pior leitura abaixo do mínimo; maiorValor = pior acima do máximo.
-- Precisa ser criada DEPOIS da vw_leituras_fora_faixa.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_alertas_resumo AS
SELECT idEmpresa,
       idAmbiente,
       camara,
       variavel,
       COUNT(*)                                          AS qtdFora,
       MIN(CASE WHEN situacao = 'abaixo' THEN valorLido END) AS menorValor,
       MAX(CASE WHEN situacao = 'acima'  THEN valorLido END) AS maiorValor,
       MIN(dtHora)                                       AS primeiraFora,
       MAX(dtHora)                                       AS ultimaFora,
       DATE_FORMAT(MIN(dtHora), '%d/%m %H:%i')           AS primeiraForaFormatada,
       DATE_FORMAT(MAX(dtHora), '%d/%m %H:%i')           AS ultimaForaFormatada
FROM vw_leituras_fora_faixa
WHERE dtHora >= NOW() - INTERVAL 1 DAY
GROUP BY idEmpresa, idAmbiente, camara, variavel;


-- ---------------------------------------------------------------------
-- 7) STATUS DOS SENSORES (alerta de sensor sem leitura)
-- Uma linha por sensor, com a última leitura e há quantos minutos ela chegou.
-- LEFT JOIN para o sensor que nunca enviou leitura aparecer (ultimaLeitura NULL).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_sensores_status AS
SELECT a.fk_Empresa                                  AS idEmpresa,
       c.idCamara                                    AS idAmbiente,
       CONCAT('Câmara ', LPAD(c.idCamara, 2, '0')) COLLATE utf8mb4_0900_ai_ci   AS camara,
       s.idSensor,
       s.tipo                                        AS tipoSensor,
       s.statuss                                     AS statusSensor,
       MAX(l.dtHora)                                 AS ultimaLeitura,
       DATE_FORMAT(MAX(l.dtHora), '%d/%m %H:%i')     AS ultimaLeituraFormatada,
       TIMESTAMPDIFF(MINUTE, MAX(l.dtHora), NOW())   AS minutosSemLeitura
FROM Sensor s
JOIN camaras c         ON c.idCamara          = s.fk_camaras
JOIN AmbienteCultivo a ON a.IdAmbienteCultivo = c.fkAmbienteCultivo
LEFT JOIN Leitura l    ON l.fkSensor          = s.idSensor
GROUP BY a.fk_Empresa, c.idCamara, s.idSensor, s.tipo, s.statuss;


SELECT * FROM vw_camaras_dashboard   WHERE idEmpresa = 1;
SELECT * FROM vw_ultima_leitura      WHERE idEmpresa = 1;
SELECT * FROM vw_alertas_resumo      WHERE idEmpresa = 1;
SELECT * FROM vw_sensores_status     WHERE idEmpresa = 1;
SELECT * FROM vw_historico_leituras  WHERE idEmpresa = 1 AND idAmbiente = 1 ORDER BY dtHora DESC, idLeitura DESC LIMIT 24;
SELECT * FROM vw_resumo_diario       WHERE idEmpresa = 1 ORDER BY dia DESC;
SELECT * FROM vw_leituras_fora_faixa WHERE idEmpresa = 1 ORDER BY dtHora DESC;
